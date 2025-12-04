# Critical Migration Challenges & Issues

## Issues That May Be Difficult to Capture in Backend

### 1. STORY PAGE BRANCHING TREE STRUCTURE ⚠️ CRITICAL

**Current Implementation**:
- Stories have a tree structure with branching narratives
- Each page can have 3-4 choices leading to different pages
- Pages reference parent_page_id (self-referential relationship)
- StoryVersion tracks the path a user took through the tree

**Challenge**:
The tree structure is naturally suited to a relational database with recursive queries. In DynamoDB:
- Cannot do recursive queries easily
- Need to denormalize the tree structure
- Tracking all possible paths becomes complex
- Querying "all pages for a story" requires scanning

**Solutions**:

**Option A: Store full tree in single item**
```json
{
  "PK": "STORY#123",
  "SK": "TREE",
  "pages": {
    "page_1": {
      "content": "...",
      "choices": ["page_2", "page_3", "page_4"]
    },
    "page_2": {
      "content": "...",
      "choices": ["page_5", "page_6"]
    }
  }
}
```
**Pros**: Single query, easy to traverse
**Cons**: 400KB item size limit, harder to update individual pages

**Option B: Individual page items with adjacency list**
```json
{
  "PK": "STORY#123",
  "SK": "PAGE#1",
  "content": "...",
  "choices": ["2", "3", "4"],
  "parent": null
}
```
**Pros**: Flexible, no size limit
**Cons**: Multiple queries to build tree, complex traversal

**Option C: Use RDS PostgreSQL instead**
```sql
WITH RECURSIVE story_tree AS (
  SELECT * FROM story_pages WHERE story_id = '123' AND parent_page_id IS NULL
  UNION ALL
  SELECT p.* FROM story_pages p
  INNER JOIN story_tree st ON p.parent_page_id = st.id
)
SELECT * FROM story_tree;
```
**Pros**: Native recursive queries, easier to implement
**Cons**: Higher cost, less scalable, needs connection pooling

**RECOMMENDATION**: Start with Option B (DynamoDB individual pages), upgrade to RDS if tree queries become too complex.

---

### 2. REAL-TIME STREAMING AI RESPONSES ⚠️ HIGH PRIORITY

**Current Implementation**:
- Uses OpenAI streaming API (`generateFirstPageStreaming()`)
- Displays story text word-by-word in real-time
- Great UX, feels magical to users

**Challenge**:
- Lambda has 30s timeout for synchronous requests
- Streaming requires long-lived connections
- API Gateway HTTP API doesn't support streaming responses (REST API has limited support)
- CloudFront doesn't support streaming well

**Solutions**:

**Option A: Server-Sent Events (SSE)**
```typescript
// Frontend
const eventSource = new EventSource('/api/stories/123/stream');
eventSource.onmessage = (event) => {
  const { content } = JSON.parse(event.data);
  appendToStory(content);
};

// Backend (Lambda@Edge or long-running compute)
res.writeHead(200, {
  'Content-Type': 'text/event-stream',
  'Cache-Control': 'no-cache',
});
for await (const chunk of openaiStream) {
  res.write(`data: ${JSON.stringify({ content: chunk })}\n\n`);
}
```
**Pros**: Standard protocol, one-way communication works
**Cons**: Lambda timeout issues, need Lambda@Edge or ECS Fargate

**Option B: WebSockets (API Gateway WebSocket API)**
```typescript
// Frontend
const ws = new WebSocket('wss://api.dreamgoat.app');
ws.onmessage = (event) => {
  const { content } = JSON.parse(event.data);
  appendToStory(content);
};

// Backend
const { connectionId } = event.requestContext;
await apiGateway.postToConnection({
  ConnectionId: connectionId,
  Data: JSON.stringify({ content: chunk })
});
```
**Pros**: Bi-directional, API Gateway native support
**Cons**: Complex connection management, need DynamoDB for connection state

**Option C: Polling (Simple Fallback)**
```typescript
// Frontend
const poll = setInterval(async () => {
  const { status, content } = await fetch(`/api/stories/123`);
  if (status === 'complete') {
    clearInterval(poll);
    displayStory(content);
  }
}, 2000);
```
**Pros**: Simple, no infrastructure changes
**Cons**: Higher latency, more API calls, worse UX

**Option D: ECS Fargate with Long-Running Tasks**
- Deploy story generation as containerized service
- No Lambda timeout limits
- Use SSE or WebSockets
**Pros**: No timeout limits, full control
**Cons**: Higher cost, more complex infrastructure

**RECOMMENDATION**:
1. Start with **Polling** (Option C) for MVP - simple, works
2. Upgrade to **WebSockets** (Option B) once core functionality proven
3. Consider **Fargate** (Option D) if scaling demands require it

---

### 3. IMAGE GENERATION LATENCY & ASYNC JOBS ⚠️ HIGH PRIORITY

**Current Implementation**:
- Cover images generated after story creation
- Avatar images generated for children
- Uses external API (takes 10-30 seconds)
- Currently blocks UI with "Generating..." state

**Challenge**:
- HTTP requests can't wait 30 seconds (timeout)
- Need background job processing
- Need to notify frontend when complete
- S3 upload adds additional time

**Backend Flow**:
```
1. POST /stories -> Lambda writes to DynamoDB (status: pending)
2. Lambda sends message to SQS queue
3. Consumer Lambda picks up message
4. Calls OpenAI image generation API (30s)
5. Uploads image to S3
6. Updates DynamoDB (status: complete, cover_image_url: s3://...)
7. Frontend needs notification
```

**Notification Options**:
- **Polling**: Frontend polls GET /stories/123 every 3s
- **WebSocket**: Server pushes update when ready
- **SSE**: Server sends completion event
- **Webhook**: Not applicable (web app, not mobile)

**Issues**:
- SQS FIFO queues have 300 messages/second limit
- Standard queues have no ordering guarantees
- Need Dead Letter Queue (DLQ) for failed generations
- Need retry logic (3 attempts, exponential backoff)
- Need cost controls (limit concurrent generations)

**RECOMMENDATION**:
```
SQS Standard Queue → Lambda Consumer (concurrency: 10)
                   ↓
              OpenAI API
                   ↓
              Upload to S3
                   ↓
         Update DynamoDB (status: complete)
                   ↓
         (Optional) Send WebSocket notification
```
Frontend polls initially, upgrade to WebSocket later.

---

### 4. MULTI-TENANT DATA ISOLATION ⚠️ CRITICAL SECURITY

**Current Implementation**:
- All data scoped by `family_group_id`
- SQLite queries filter by family_group_id locally
- No risk of cross-family data leaks (local DB per user)

**Challenge**:
In cloud backend, ALL families share same database. One bug could leak data across families.

**Attack Vectors**:
1. User modifies JWT to change family_group_id claim
2. API endpoint forgets to filter by family_group_id
3. DynamoDB query returns data from other families
4. S3 URLs predictable, user guesses other family's images

**Solutions**:

**1. JWT Claims Validation**
```typescript
// Lambda authorizer
const decoded = jwt.verify(token, publicKey);
const familyGroupId = decoded['custom:family_group_id'];

// NEVER trust client-provided family_group_id
// ALWAYS use JWT claim

if (requestBody.family_group_id !== familyGroupId) {
  throw new Error('Forbidden');
}
```

**2. DynamoDB Query Enforcement**
```typescript
// WRONG - allows injection
const params = {
  TableName: 'dreamgoat',
  KeyConditionExpression: 'PK = :pk',
  ExpressionAttributeValues: {
    ':pk': `FAMILY#${req.body.familyId}` // DANGEROUS
  }
};

// RIGHT - use JWT claim
const familyGroupId = event.requestContext.authorizer.claims['custom:family_group_id'];
const params = {
  TableName: 'dreamgoat',
  KeyConditionExpression: 'PK = :pk',
  ExpressionAttributeValues: {
    ':pk': `FAMILY#${familyGroupId}` // SAFE
  }
};
```

**3. S3 Pre-Signed URLs**
```typescript
// Generate pre-signed URL for uploads
const uploadUrl = s3.getSignedUrl('putObject', {
  Bucket: 'dreamgoat-avatars',
  Key: `${familyGroupId}/${childId}/avatar.png`, // Include family ID in path
  Expires: 300 // 5 minutes
});

// Validate family ownership before generating pre-signed GET URL
const child = await getChild(childId);
if (child.family_group_id !== familyGroupId) {
  throw new Error('Forbidden');
}
```

**4. RLS-like Pattern (Row-Level Security)**
```typescript
// Middleware that automatically adds family filter
function withFamilyScope(handler) {
  return async (event) => {
    const familyGroupId = event.requestContext.authorizer.claims['custom:family_group_id'];
    event.familyGroupId = familyGroupId; // Inject into context
    return handler(event);
  };
}

// Usage
export const getStories = withFamilyScope(async (event) => {
  // event.familyGroupId is guaranteed to be from JWT
  const stories = await db.query({
    PK: `FAMILY#${event.familyGroupId}`,
    SK: { beginsWith: 'STORY#' }
  });
  return { statusCode: 200, body: JSON.stringify(stories) };
});
```

**RECOMMENDATION**:
- Use middleware pattern to enforce family scoping on EVERY query
- Write integration tests that attempt cross-family access
- Use AWS IAM policies to restrict S3 access by path prefix
- Log all family_group_id accesses for audit trail
- Implement rate limiting per family (prevent abuse)

---

### 5. OFFLINE SUPPORT & LOCAL CACHING ⚠️ MEDIUM PRIORITY

**Current Implementation**:
- SQLite database works offline
- Stories readable without internet
- AsyncStorage persists state
- Images cached in local filesystem

**Challenge**:
Web apps require internet connection. Offline support is harder.

**User Scenarios**:
1. User reading story on plane (no internet)
2. User in subway (intermittent connection)
3. User creates story, loses connection mid-generation

**Solutions**:

**Option A: Progressive Web App (PWA) with Service Workers**
```javascript
// service-worker.js
self.addEventListener('fetch', (event) => {
  event.respondWith(
    caches.match(event.request).then((cachedResponse) => {
      return cachedResponse || fetch(event.request);
    })
  );
});

// Cache stories for offline reading
const cache = await caches.open('stories-v1');
await cache.put('/api/stories/123', response);
```

**Option B: IndexedDB for Local Storage**
```typescript
// Store stories locally
const db = await openDB('dreamgoat', 1, {
  upgrade(db) {
    db.createObjectStore('stories', { keyPath: 'id' });
  },
});

await db.put('stories', story);
const story = await db.get('stories', storyId);
```

**Option C: Background Sync API**
```typescript
// Queue mutations when offline
navigator.serviceWorker.ready.then((registration) => {
  registration.sync.register('sync-stories');
});

self.addEventListener('sync', (event) => {
  if (event.tag === 'sync-stories') {
    event.waitUntil(syncStories());
  }
});
```

**Conflict Resolution**:
- What if user edits story offline, another family member edits online?
- Last-write-wins? Merge changes? Show conflict UI?

**RECOMMENDATION**:
- Start WITHOUT offline support (simpler, faster to market)
- Add PWA + IndexedDB in Phase 2 if users demand it
- Focus on graceful degradation (show "No internet" message, cache last viewed stories)

---

### 6. AI API COST CONTROL ⚠️ HIGH PRIORITY

**Current Implementation**:
- No rate limiting
- Users can generate unlimited stories
- Each story page costs $0.01-0.05 (GPT-4o)
- Cover images cost $0.04 (DALL-E)

**Challenge**:
Without controls, a single malicious user could cost $1000s/day.

**Attack Vectors**:
1. User creates 1000 stories in a loop
2. User generates 100-page story (normally 5-15 pages)
3. User regenerates cover image repeatedly
4. Bot creates fake accounts and spams API

**Cost Breakdown**:
```
GPT-4o: $0.005/1k input tokens, $0.015/1k output tokens
Average story page: 100 input tokens (prompt) + 200 output tokens = $0.0035
10-page story: $0.035
Cover image (DALL-E 3): $0.04
Title generation: $0.001
TOTAL per story: ~$0.076

1000 stories/day = $76/day = $2280/month (just AI costs!)
```

**Solutions**:

**1. Rate Limiting (Application Layer)**
```typescript
// DynamoDB table for rate limits
{
  PK: 'FAMILY#123',
  SK: 'RATE_LIMIT#2024-01-15',
  stories_created: 5,
  pages_generated: 47,
  images_generated: 5
}

// Before creating story
const today = new Date().toISOString().split('T')[0];
const limits = await db.get({ PK: `FAMILY#${familyId}`, SK: `RATE_LIMIT#${today}` });

if (limits.stories_created >= 10) {
  throw new Error('Daily story limit reached (10/day)');
}
```

**2. AWS WAF Rate Limiting (Infrastructure Layer)**
```hcl
resource "aws_wafv2_web_acl" "api" {
  rule {
    name     = "RateLimitRule"
    priority = 1

    action {
      block {}
    }

    statement {
      rate_based_statement {
        limit              = 100 # requests per 5 minutes
        aggregate_key_type = "IP"
      }
    }
  }
}
```

**3. API Gateway Throttling**
```hcl
resource "aws_api_gateway_method_settings" "stories" {
  method_path = "*/POST"
  settings {
    throttling_rate_limit  = 10  # requests per second
    throttling_burst_limit = 20
  }
}
```

**4. Cognito User Pool Quotas**
- Limit: 5 family groups per user
- Limit: 10 children per family
- Limit: 100 stories per family

**5. Cost-Optimized AI Models**
```typescript
// Use cheaper models for simple tasks
const generateTitle = () => {
  return anthropic.messages.create({
    model: 'claude-3-haiku-20240307', // $0.00025/1k tokens (20x cheaper!)
    max_tokens: 50,
    messages: [{ role: 'user', content: 'Generate title for story about...' }]
  });
};

// Use GPT-4o only for story content
const generatePage = () => {
  return openai.chat.completions.create({
    model: 'gpt-4o',
    max_tokens: 200,
    messages: [...]
  });
};
```

**6. Caching AI Responses**
```typescript
// Cache common prompts
const cacheKey = `story:${childAge}:${setting}:${scene}:${characters.join(',')}`;
const cached = await redis.get(cacheKey);
if (cached) return JSON.parse(cached);

const response = await openai.chat.completions.create(...);
await redis.set(cacheKey, JSON.stringify(response), 'EX', 3600); // 1 hour TTL
```

**RECOMMENDATION**:
- Implement ALL of the above (defense in depth)
- Start with strict limits (5 stories/day), relax based on analytics
- Monitor costs daily with CloudWatch alarms
- Add Stripe billing if usage exceeds free tier (future monetization)

---

### 7. COGNITO GOOGLE OAUTH MIGRATION ⚠️ MEDIUM PRIORITY

**Current Implementation**:
- Google OAuth via expo-auth-session
- Demo mode for testing
- No real user database

**Challenge**:
- Need to migrate OAuth flow to Cognito
- Existing demo users need migration
- Google OAuth setup requires domain verification
- Need to handle OAuth errors gracefully

**Cognito Setup**:
```
1. Create Cognito User Pool
2. Configure Google as Identity Provider
3. Add Google Client ID/Secret
4. Configure callback URLs (http://localhost:3000/auth/callback, https://app.dreamgoat.com/auth/callback)
5. Configure hosted UI (optional) or use AWS Amplify SDK
```

**Frontend Flow**:
```typescript
import { CognitoIdentityProviderClient, InitiateAuthCommand } from '@aws-sdk/client-cognito-identity-provider';

// 1. Redirect to Google OAuth
const authUrl = `https://dreamgoat.auth.us-east-1.amazoncognito.com/oauth2/authorize?
  client_id=${clientId}&
  response_type=code&
  scope=openid+email+profile&
  redirect_uri=${redirectUri}`;
window.location.href = authUrl;

// 2. Handle callback
const code = new URLSearchParams(window.location.search).get('code');
const response = await fetch('https://dreamgoat.auth.us-east-1.amazoncognito.com/oauth2/token', {
  method: 'POST',
  headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
  body: new URLSearchParams({
    grant_type: 'authorization_code',
    client_id: clientId,
    code: code,
    redirect_uri: redirectUri,
  }),
});
const { id_token, access_token, refresh_token } = await response.json();

// 3. Store tokens
localStorage.setItem('id_token', id_token);
```

**Issues**:
- Google OAuth requires verified domain (need dreamgoat.com)
- Localhost won't work for production (need ngrok for dev)
- Token refresh logic needed (access tokens expire after 1 hour)
- Need to handle "user cancelled OAuth" gracefully

**User Migration**:
```typescript
// Migrate demo users to Cognito
const adminCreateUser = new AdminCreateUserCommand({
  UserPoolId: userPoolId,
  Username: user.email,
  UserAttributes: [
    { Name: 'email', Value: user.email },
    { Name: 'name', Value: user.name },
    { Name: 'custom:family_group_id', Value: user.family_group_id },
  ],
  MessageAction: 'SUPPRESS', // Don't send welcome email
});
await cognito.send(adminCreateUser);

// Set permanent password
const adminSetPasswordCommand = new AdminSetUserPasswordCommand({
  UserPoolId: userPoolId,
  Username: user.email,
  Password: generateRandomPassword(),
  Permanent: true,
});
await cognito.send(adminSetPasswordCommand);
```

**RECOMMENDATION**:
- Use AWS Amplify SDK for Cognito integration (simpler than raw SDK)
- Implement password reset flow (forgot password)
- Add email verification (Cognito sends code)
- Implement token refresh logic (use refresh_token before access_token expires)

---

### 8. FAMILY INVITE CODE SYSTEM ⚠️ LOW PRIORITY

**Current Implementation**:
- 6-character uppercase invite codes (e.g., "XYZ123")
- Stored in FamilyGroup.invite_code
- Users enter code to join family
- Max 5 members per family

**Challenge**:
- Invite codes must be globally unique
- Need to prevent brute-force guessing
- Need to expire codes (optional)
- Need to track who invited whom (analytics)

**Collision Probability**:
```
6 characters, uppercase + digits = 36^6 = 2,176,782,336 possibilities
1,000 families = 0.00005% collision chance (negligible)
```

**Generation**:
```typescript
function generateInviteCode(): string {
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
  let code = '';
  for (let i = 0; i < 6; i++) {
    code += chars[Math.floor(Math.random() * chars.length)];
  }
  return code;
}

// Ensure uniqueness
let code = generateInviteCode();
while (await familyExists(code)) {
  code = generateInviteCode();
}
```

**DynamoDB Lookup**:
```typescript
// GSI on invite_code
const params = {
  TableName: 'dreamgoat',
  IndexName: 'InviteCodeIndex',
  KeyConditionExpression: 'invite_code = :code',
  ExpressionAttributeValues: {
    ':code': inviteCode
  }
};
const result = await db.query(params);
if (result.Items.length === 0) {
  throw new Error('Invalid invite code');
}
```

**Security**:
- Rate limit invite code lookups (10/minute per IP)
- Log failed attempts (detect brute force)
- Optional: Add CAPTCHA after 3 failed attempts

**RECOMMENDATION**:
- Current implementation is fine
- Add rate limiting to prevent brute force
- Consider time-based codes (expire after 7 days) for future enhancement

---

### 9. STORY VERSIONING & BRANCHING PATHS ⚠️ LOW PRIORITY

**Current Implementation**:
- StoryVersion table tracks user's path through story
- version_name, page_path (JSON array of page IDs)
- Users can replay story with different choices

**Challenge**:
- How to display version history UI?
- How to compare versions?
- How to share a specific version?

**DynamoDB Schema**:
```json
{
  "PK": "STORY#123",
  "SK": "VERSION#v1",
  "version_name": "Happy Ending",
  "page_path": ["1", "2", "5", "12", "15"],
  "created_at": "2024-01-15T10:30:00Z"
}
```

**Query All Versions**:
```typescript
const versions = await db.query({
  KeyConditionExpression: 'PK = :pk AND begins_with(SK, :sk)',
  ExpressionAttributeValues: {
    ':pk': `STORY#${storyId}`,
    ':sk': 'VERSION#'
  }
});
```

**UI Considerations**:
- Show "You've completed this story 3 times" badge
- Show branching diagram (tree visualization)
- Let users name their versions ("Brave ending", "Silly ending")

**RECOMMENDATION**:
- Implement basic versioning in Phase 1
- Add UI for version history in Phase 2
- Tree visualization is nice-to-have, not critical

---

### 10. ANALYTICS EVENT VOLUME & COST ⚠️ MEDIUM PRIORITY

**Current Implementation**:
- No analytics currently

**Proposed**:
- Track 40+ metrics (see main plan)
- Kinesis Data Streams → Firehose → S3 → Athena

**Challenge**:
High-frequency events can get expensive fast.

**Event Volume Estimate** (1000 active users):
```
page_viewed: 50,000/day (50 pages/user/day)
choice_selected: 10,000/day
story_page_generated: 10,000/day
session_started/ended: 5,000/day

Total: ~75,000 events/day = 2.25M events/month
```

**Kinesis Costs**:
```
Kinesis Data Streams:
  - $0.015 per shard-hour
  - 1 shard = 1000 records/sec, 1 MB/sec
  - For 2.25M events/month: 1 shard = $10.80/month

Kinesis Firehose:
  - $0.029 per GB ingested
  - 2.25M events * 1 KB/event = 2.25 GB/month = $0.07/month

S3 Storage:
  - $0.023 per GB/month
  - 2.25 GB * 12 months = 27 GB/year = $0.62/month

Athena Queries:
  - $5 per TB scanned
  - 27 GB scanned/month = $0.14/month

Total: ~$12/month for analytics (at 1000 users)
```

**Cost Optimization**:
- Sample events (only track 10% of page_viewed events)
- Batch events client-side (send every 30 seconds)
- Use S3 Lifecycle to delete old data (> 90 days to Glacier)
- Partition S3 by date for faster Athena queries

**RECOMMENDATION**:
- Start simple with fewer events
- Add more events as budget allows
- Use sampling for high-frequency events

---

## Summary of Critical Issues

### Must Address Before Launch:
1. ✅ **Story tree structure** - Use DynamoDB with individual page items
2. ✅ **Multi-tenant security** - Enforce family_group_id in middleware
3. ✅ **AI cost control** - Rate limiting + cheaper models + caching

### Should Address in Phase 1:
4. ✅ **Real-time streaming** - Start with polling, upgrade to WebSockets
5. ✅ **Image generation jobs** - SQS + Lambda consumer + polling
6. ✅ **Cognito OAuth** - AWS Amplify + Google provider

### Can Defer to Phase 2:
7. ⏸️ **Offline support** - PWA + IndexedDB (nice-to-have)
8. ⏸️ **Version history UI** - Basic versioning works, fancy UI later
9. ⏸️ **Advanced analytics** - Start with core metrics, expand later

### Non-Issues (Already Solved):
10. ✅ **Invite code system** - Current design is fine
11. ✅ **Component migration** - React Native → React is straightforward
12. ✅ **State management** - Zustand works on web

---

## Recommended Prioritization

**Phase 1 (MVP - 8 weeks)**:
- Basic auth (Cognito + Google OAuth)
- Family + children + story elements CRUD
- Story generation (polling-based)
- Image generation (SQS jobs + polling)
- Multi-tenant security
- Rate limiting

**Phase 2 (Scale - 4 weeks)**:
- WebSocket real-time updates
- Advanced analytics
- Cost optimization (caching, cheaper models)
- Performance tuning

**Phase 3 (Polish - 4 weeks)**:
- Offline support (PWA)
- Version history UI
- Branching diagram visualization
- Advanced BI dashboards

Total: 16 weeks (4 months) to production-ready
