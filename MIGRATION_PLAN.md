# DreamGoat Story App - Mobile to Web Migration Plan

## Executive Summary

**Project**: Migrate React Native/Expo story generation app to web application with AWS cloud backend

**Good News**: The app is React Native (not native Swift), making web migration significantly easier:
- ✅ Already TypeScript/React-based
- ✅ Well-structured data models
- ✅ Clear separation of concerns
- ✅ Reusable business logic

**Scope**:
1. Convert React Native UI to React Web (Next.js/Vite)
2. Migrate SQLite → AWS DynamoDB/RDS
3. Implement AWS Cognito authentication
4. Move file storage to S3
5. Build RESTful/GraphQL API (API Gateway + Lambda)
6. Implement comprehensive analytics pipeline
7. Infrastructure as Code (Terraform)
8. CI/CD with GitHub Actions

---

## 1. Current Architecture Analysis

### Technology Stack
- **Framework**: React Native (Expo) 53.0.9
- **Language**: TypeScript 5.8.3
- **Database**: SQLite (local, expo-sqlite)
- **State**: Zustand + AsyncStorage
- **Auth**: Google OAuth (demo mode currently)
- **AI Services**: OpenAI GPT-4o, Anthropic Claude, Grok
- **Image Gen**: Vibecode API (OpenAI backend)
- **Styling**: NativeWind (Tailwind CSS)

### Data Models
**8 Core Entities**:
1. **User** - email, name, avatar_url, family_group_id, is_family_owner
2. **FamilyGroup** - name, invite_code (6-char), owner_id, max 5 members
3. **Child** - name, age (0-18), gender, avatar_url, family_group_id
4. **StoryCharacter** - name, description, gender, family_group_id
5. **StorySetting** - name, description, family_group_id
6. **StoryScene** - name, description, family_group_id
7. **Story** - title, child_id, setting_id, scene_id, character_ids[], cover_image_url, should_rhyme, is_completed
8. **StoryPage** - story_id, page_number, content, choices[], parent_page_id (branching), is_ending

**Relationships**:
- User → FamilyGroup (many-to-one)
- Child → FamilyGroup (many-to-one)
- Story → Child, Setting, Scene, Characters (many-to-one, many-to-many)
- StoryPage → Story, StoryPage (many-to-one, self-referential)
- **Multi-tenant**: All data isolated by `family_group_id`

### Key Features
- AI-powered story generation with branching narratives
- Age-appropriate content (2-18 years, 6 age groups)
- Rhyming verse mode (Dr. Seuss style, but a different rhyming style for each age group)
- Cover image generation
- Story versioning (track user paths)
- Family collaboration (max 5 members)
- Custom story elements (characters, settings, scenes)
- 3-4 AI-generated choices per page + custom input
- Story library with filtering

---

## 2. Target Web Architecture

### Frontend Stack (Recommendation)

**Option A: Next.js 15 (App Router)** ⭐ RECOMMENDED
- Server-side rendering for SEO
- Built-in API routes (optional, use for BFF pattern)
- Image optimization
- Route-based code splitting
- Edge runtime support
- TypeScript native

**Option B: Vite + React**
- Faster dev experience
- Simpler mental model
- Better for SPA without SEO needs
- Lighter bundle size

**Shared Technologies**:
- **React 19** (upgrade from current 19.0.0)
- **TypeScript** (keep existing 5.8.3)
- **Tailwind CSS** (reuse existing styles)
- **Zustand** (state management, works great on web)
- **TanStack Query** (React Query) - for API data fetching/caching
- **React Router** (if Vite) or Next.js routing

### Component Migration Strategy

**React Native → React Web Mapping**:
```
View → div
Text → span/p
ScrollView → div with overflow-scroll
FlatList → virtualized list (react-window)
TouchableOpacity → button
Image → Next Image or img
TextInput → input/textarea
Modal → Radix UI Dialog or Headless UI
SafeAreaView → CSS viewport units
```

**UI Component Library** (choose one):
- **Shadcn/ui** - Tailwind-based, accessible (⭐ RECOMMENDED)
- **Radix UI** - Unstyled primitives
- **Headless UI** - Tailwind Labs official

**Animation Migration**:
- React Native Reanimated → Framer Motion or react-spring
- Lottie → lottie-react (web version)

---

## 3. AWS Infrastructure Architecture

### 3.1 Authentication & Authorization

**AWS Cognito User Pools**
- User registration/login
- Google OAuth integration (migrate existing)
- Multi-factor authentication (optional)
- Password reset flows
- JWT token issuance

**User Identity**:
```
Cognito User Pool:
  - Username: email
  - Attributes: name, email, family_group_id (custom)
  - Groups: family_owners, family_members
```

**Authorization Strategy**:
- Cognito JWT tokens in Authorization header
- Lambda authorizer validates tokens
- Row-level security via family_group_id claims
- API Gateway validates tokens before Lambda invocation

### 3.2 Database Layer

**Option A: Amazon DynamoDB** ⭐ RECOMMENDED
**Pros**:
- Serverless, auto-scaling
- Pay-per-request pricing
- Single-digit millisecond latency
- Built-in backup/PITR
- Global tables for multi-region

**Cons**:
- No complex joins
- Requires denormalization
- Query pattern design upfront

**DynamoDB Table Design**:

**Single-Table Design** (recommended for cost/performance):
```
Table: dreamgoat-production
PK                          SK                          Attributes
-------------------------------------------------------------------
FAMILY#{familyId}           METADATA                    name, invite_code, owner_id, created_at
FAMILY#{familyId}           USER#{userId}               email, name, avatar_url, is_family_owner
FAMILY#{familyId}           CHILD#{childId}             name, age, gender, avatar_url, created_by
FAMILY#{familyId}           CHARACTER#{characterId}     name, description, gender, created_by
FAMILY#{familyId}           SETTING#{settingId}         name, description, created_by
FAMILY#{familyId}           SCENE#{sceneId}             name, description, created_by
FAMILY#{familyId}           STORY#{storyId}             title, child_id, setting_id, character_ids[], cover_image_url, ...
STORY#{storyId}             PAGE#{pageNumber}           content, choices[], parent_page_id, is_ending
USER#{userId}               METADATA                    email, name, family_group_id (for user lookup)
INVITE#{inviteCode}         METADATA                    family_id (GSI for invite code lookup)
```

**GSIs (Global Secondary Indexes)**:
1. **GSI1**: InviteCode lookup
   - PK: invite_code, SK: METADATA
2. **GSI2**: User email lookup
   - PK: email, SK: USER#{userId}
3. **GSI3**: Child stories lookup
   - PK: FAMILY#{familyId}#CHILD#{childId}, SK: STORY#{storyId}

**Option B: Amazon RDS (PostgreSQL)**
**Pros**:
- Familiar SQL
- ACID transactions
- Complex queries
- Relational integrity

**Cons**:
- Higher cost
- Manual scaling
- Connection pooling needed (RDS Proxy)

**If RDS, use**:
- **Engine**: PostgreSQL 16
- **Instance**: db.t4g.micro (dev), db.r6g.large (prod)
- **Storage**: GP3 SSD with autoscaling
- **Multi-AZ**: Production only
- **Read Replicas**: For analytics queries

### 3.3 File Storage

**Amazon S3**

**Buckets**:
1. **dreamgoat-user-avatars-{env}**
   - Child avatars
   - User profile images
   - Public read, authenticated write
   - Lifecycle: Delete after 365 days of no access

2. **dreamgoat-story-covers-{env}**
   - AI-generated cover images
   - Public read (CloudFront CDN)
   - Lifecycle: Glacier after 90 days

3. **dreamgoat-backups-{env}**
   - Database backups
   - Private bucket
   - Lifecycle: Delete after 30 days

**CloudFront CDN**:
- Origin: S3 buckets
- Cache images globally
- Custom domain: cdn.dreamgoat.app
- Signed URLs for private content (optional)

**S3 Security**:
- Block public access by default
- Bucket policies for CloudFront OAI
- Pre-signed URLs for uploads (Lambda generates)
- Encryption at rest (SSE-S3)

### 3.4 API Layer

**Amazon API Gateway (REST API or HTTP API)**

**HTTP API** ⭐ RECOMMENDED (cheaper, simpler):
- JWT authorizer (Cognito)
- CORS configuration
- Rate limiting (throttle)
- Request validation

**Routes**:
```
POST   /auth/register
POST   /auth/login
GET    /auth/me

# Family
POST   /families
GET    /families/{familyId}
POST   /families/{familyId}/join
GET    /families/{familyId}/members

# Children
GET    /children
POST   /children
PUT    /children/{childId}
DELETE /children/{childId}

# Story Elements
GET    /characters
POST   /characters
PUT    /characters/{characterId}
DELETE /characters/{characterId}
# (same for /settings, /scenes)

# Stories
GET    /stories
POST   /stories
GET    /stories/{storyId}
PUT    /stories/{storyId}
DELETE /stories/{storyId}
GET    /stories/{storyId}/pages
POST   /stories/{storyId}/pages
GET    /stories/{storyId}/pages/{pageNumber}

# Assets
POST   /assets/generate-cover        # Trigger cover generation
POST   /assets/generate-avatar        # Trigger avatar generation
POST   /assets/upload-url             # Get pre-signed S3 URL

# Analytics Events
POST   /events                        # Track user events
```

### 3.5 Compute Layer

**AWS Lambda Functions**

**Runtime**: Node.js 20.x (TypeScript compiled)

**Functions**:
1. **api-handler** (main API routes)
   - Memory: 1024 MB
   - Timeout: 30s
   - Provisioned concurrency: 2 (prod)

2. **story-generator**
   - Memory: 2048 MB (AI API calls)
   - Timeout: 120s
   - Async invocation from API

3. **image-generator**
   - Memory: 512 MB
   - Timeout: 180s
   - SQS queue for jobs

4. **title-generator**
   - Memory: 512 MB
   - Timeout: 60s
   - SQS queue for jobs

5. **analytics-ingestion**
   - Memory: 256 MB
   - Timeout: 15s
   - Kinesis Data Streams input

6. **analytics-processor**
   - Memory: 512 MB
   - Timeout: 300s
   - Scheduled (EventBridge)

**Lambda Layers**:
- Shared dependencies (OpenAI SDK, AWS SDK)
- Reduce cold start times
- Share code across functions

### 3.6 Background Job Processing

**Amazon SQS (Simple Queue Service)**

**Queues**:
1. **image-generation-queue**
   - Max message size: 256 KB
   - Visibility timeout: 180s
   - DLQ: image-generation-dlq

2. **title-generation-queue**
   - Visibility timeout: 60s
   - DLQ: title-generation-dlq

3. **analytics-events-queue**
   - High throughput
   - FIFO not required

**EventBridge (CloudWatch Events)**:
- Scheduled analytics aggregation (hourly/daily)
- Cleanup old data (monthly)
- Generate reports (weekly)

### 3.7 Real-Time Updates

**Option A: WebSockets (API Gateway WebSocket API)**
- Bi-directional communication
- For real-time story generation streaming
- Connection management in DynamoDB

**Option B: Server-Sent Events (SSE)**
- Simpler, one-way
- Use for progress updates
- No connection state needed

**Option C: Polling (Fallback)**
- Client polls /stories/{storyId}/status
- Simple, no infrastructure
- Higher latency, more requests

### 3.8 Secrets Management

**AWS Secrets Manager**

**Secrets**:
- OpenAI API Key
- Anthropic API Key
- Grok API Key
- Database credentials (if RDS)
- JWT signing secret
- Third-party API keys

**Rotation**: Automated rotation every 90 days

### 3.9 Monitoring & Logging

**CloudWatch**:
- Lambda logs (structured JSON)
- API Gateway access logs
- Custom metrics (story generation time, API errors)
- Alarms (error rate > 5%, latency > 2s)

**X-Ray**:
- Distributed tracing
- Lambda → DynamoDB → S3 traces
- Performance bottleneck identification

**Cost Explorer**:
- Budget alerts ($100/month dev, $500/month prod)
- Cost allocation tags

---

## 4. Analytics & BI Metrics

### 4.1 Analytics Architecture

**AWS Kinesis Data Streams** → **Kinesis Data Firehose** → **S3 Data Lake** → **Athena/QuickSight**

**Data Flow**:
```
Web App → POST /events → Lambda → Kinesis Data Streams
                                    ↓
                         Kinesis Data Firehose
                                    ↓
                    S3 (partitioned by date)
                                    ↓
                         AWS Glue Crawler
                                    ↓
                              Athena Queries
                                    ↓
                            QuickSight Dashboards
```

### 4.2 Event Tracking Schema

**Base Event**:
```typescript
{
  event_id: string (UUID)
  timestamp: ISO 8601
  user_id: string
  family_group_id: string
  session_id: string
  event_type: string
  event_properties: object
  user_properties: {
    family_size: number
    is_family_owner: boolean
    account_age_days: number
  }
  device: {
    platform: 'web' | 'ios' | 'android'
    browser: string
    os: string
    screen_resolution: string
  }
}
```

### 4.3 Key Metrics to Track

#### User Engagement Metrics
1. **Daily Active Users (DAU)** - Unique users per day
2. **Weekly Active Users (WAU)**
3. **Monthly Active Users (MAU)**
4. **DAU/MAU Ratio** - Stickiness metric
5. **Session Duration** - Avg time per session
6. **Sessions per User** - Daily/weekly/monthly
7. **Retention Rate** - Day 1, Day 7, Day 30
8. **Churn Rate** - Users who don't return

#### Story Creation Metrics
9. **Stories Created** - Total, per user, per child
10. **Story Completion Rate** - % of stories marked complete
11. **Pages per Story** - Avg pages generated
12. **Story Generation Time** - Time to first page
13. **Cover Generation Success Rate**
14. **Title Generation Success Rate**
15. **Branching Depth** - How deep users go in story tree
16. **Choice Selection Distribution** - Which choices most popular
17. **Custom Input Usage** - % using custom continuations
18. **Rhyming Mode Usage** - % of stories with rhymes

#### Content Engagement Metrics
19. **Reading Time** - Time spent reading vs creating
20. **Stories Read** - Stories completed by users
21. **Pages Read per Session**
22. **Favorite Characters** - Most used in stories
23. **Favorite Settings** - Most popular settings
24. **Favorite Scenes** - Most popular scenes
25. **Age Group Distribution** - Stories by child age

#### Family Metrics
26. **Family Size Distribution** - 1, 2, 3, 4, 5 members
27. **Invite Success Rate** - % of invites accepted
28. **Children per Family** - Avg number of children
29. **Collaborative Stories** - Stories with multiple contributors
30. **Family Ownership** - % of families with active owners

#### Technical Metrics
31. **API Latency** - p50, p95, p99
32. **API Error Rate** - % failed requests
33. **AI API Success Rate** - OpenAI/Anthropic/Grok uptime
34. **Image Generation Success Rate**
35. **Database Query Performance** - Avg query time
36. **S3 Upload Success Rate**
37. **WebSocket Connection Stability** (if implemented)
38. **Cache Hit Rate** - CloudFront/API cache

#### Business Metrics (Future)
39. **Conversion Rate** - Free to paid (if applicable)
40. **Revenue per User** (if monetization)
41. **Customer Acquisition Cost** (CAC)
42. **Lifetime Value** (LTV)
43. **Referral Rate** - User invites sent/accepted

### 4.4 Event Types to Capture

**Authentication Events**:
- `user_registered`
- `user_logged_in`
- `user_logged_out`
- `oauth_initiated`
- `oauth_completed`

**Family Events**:
- `family_created`
- `family_joined`
- `invite_code_generated`
- `invite_sent`
- `member_removed`

**Child Events**:
- `child_created`
- `child_edited`
- `child_deleted`
- `avatar_generated`

**Story Element Events**:
- `character_created`
- `setting_created`
- `scene_created`
- `character_deleted`
- `setting_deleted`
- `scene_deleted`

**Story Events**:
- `story_creation_started`
- `story_creation_completed`
- `story_page_generated`
- `story_choice_selected`
- `story_custom_input_submitted`
- `story_completed`
- `story_deleted`
- `cover_image_generated`
- `title_generated`
- `story_version_created`

**Reading Events**:
- `story_opened`
- `story_page_viewed`
- `reading_session_started`
- `reading_session_ended`

**Error Events**:
- `api_error`
- `ai_generation_failed`
- `image_generation_failed`
- `upload_failed`

### 4.5 QuickSight Dashboard Design

**Dashboard 1: User Overview**
- MAU/WAU/DAU trend lines
- New user registrations (daily)
- Retention cohort analysis
- User segmentation (by family size)

**Dashboard 2: Story Analytics**
- Stories created (daily/weekly)
- Avg pages per story
- Completion rate trend
- Most popular characters/settings/scenes
- Age group distribution

**Dashboard 3: Engagement**
- Session duration distribution
- Pages read per session
- Story creation funnel
- Branching depth heatmap

**Dashboard 4: Technical Performance**
- API latency percentiles
- Error rate by endpoint
- AI API uptime
- Database performance
- S3 upload success rate

**Dashboard 5: Family Insights**
- Family size distribution
- Invite conversion funnel
- Children per family
- Collaborative activity

---

## 5. Migration Challenges & Solutions

### Challenge 1: SQLite → DynamoDB/RDS

**Problem**:
- SQLite is relational, DynamoDB is NoSQL
- Existing joins need redesign
- Queries like "get all stories for a child" require rethinking

**Solution**:
- Use single-table design with composite keys
- Denormalize data (store character names in Story)
- Implement eventual consistency patterns
- Use GSIs for secondary access patterns

**Migration Path**:
1. Export SQLite to JSON
2. Transform to DynamoDB format
3. Batch write to DynamoDB using AWS SDK
4. Validate data integrity

**Alternative**: Use RDS PostgreSQL for easier migration, accept higher cost

### Challenge 2: Real-Time Story Generation

**Problem**:
- Current: Streaming AI responses in React Native
- Web: Need similar real-time feedback

**Solution Options**:
1. **WebSockets**: Full bi-directional, complex infrastructure
2. **SSE (Server-Sent Events)**: One-way, simpler, good for streaming
3. **Long Polling**: Fallback, higher latency

**Recommended**: SSE for story generation progress
```typescript
// Client
const eventSource = new EventSource('/stories/123/stream');
eventSource.onmessage = (event) => {
  const data = JSON.parse(event.data);
  updateStoryPage(data);
};

// Server (Lambda@Edge or long-running Lambda)
response.writeHead(200, {
  'Content-Type': 'text/event-stream',
  'Cache-Control': 'no-cache',
});
response.write(`data: ${JSON.stringify({ content: 'Once upon...' })}\n\n`);
```

### Challenge 3: Image Storage & CDN

**Problem**:
- Currently: Vibecode API stores images
- Future: Self-hosted on S3

**Solution**:
1. Generate image via OpenAI API (from Lambda)
2. Upload to S3 bucket
3. Return CloudFront URL
4. Store URL in DynamoDB
5. Implement signed URLs if privacy needed

**Image Optimization**:
- Use Next.js Image component (auto-optimization)
- Serve WebP format via CloudFront
- Lazy load images below the fold
- Responsive images (srcset)

### Challenge 4: Authentication Migration

**Problem**:
- Current: Demo mode, no real auth
- Future: Cognito with Google OAuth

**Solution**:
1. Set up Cognito User Pool
2. Configure Google OAuth provider
3. Implement JWT validation in API Gateway
4. Store family_group_id as custom attribute
5. Implement row-level security in Lambda

**User Migration**:
- Export existing demo users
- Create Cognito users via Admin API
- Send password reset emails
- Gradual migration over 30 days

### Challenge 5: Family Multi-Tenancy

**Problem**:
- Ensure data isolation
- Prevent cross-family data access

**Solution**:
- **DynamoDB**: PK starts with FAMILY#{familyId}
- **Lambda**: Extract family_group_id from JWT
- **Query**: Always include family_group_id filter
- **API**: Validate user belongs to family before mutations

**Security Checks**:
```typescript
// Lambda authorizer
const familyGroupId = decodedToken['custom:family_group_id'];

// Every query
const params = {
  TableName: 'dreamgoat-production',
  KeyConditionExpression: 'PK = :pk',
  ExpressionAttributeValues: {
    ':pk': `FAMILY#${familyGroupId}`
  }
};
```

### Challenge 6: Offline Support

**Problem**:
- React Native: Works offline with SQLite
- Web: Requires internet connection

**Solution**:
- **Service Workers**: Cache static assets
- **IndexedDB**: Cache stories for offline reading
- **Background Sync**: Queue mutations when offline
- **Progressive Web App (PWA)**: Installable, offline-first

**Recommended**: Start without offline, add later if needed

### Challenge 7: AI API Key Security

**Problem**:
- Current: API keys in mobile app (exposed)
- Future: Keys must be server-side only

**Solution**:
- Store keys in AWS Secrets Manager
- Lambda fetches secrets at runtime
- Client never sees API keys
- Rotate keys every 90 days

### Challenge 8: Cost Management

**Problem**:
- AI APIs are expensive ($0.01-0.05 per story page)
- S3 storage costs
- DynamoDB read/write costs

**Solution**:
1. **Rate Limiting**: Max 10 stories/day per family
2. **Caching**: Cache generated content (DynamoDB TTL)
3. **Cost Alerts**: CloudWatch alarms at $100/month
4. **Optimize AI Prompts**: Reduce token usage
5. **Use Claude Haiku**: Cheaper model for simple tasks
6. **Image Compression**: Compress uploads before S3

### Challenge 9: Story Page Tree Complexity

**Problem**:
- Branching narratives create tree structure
- Need to query "all pages for story" efficiently

**Solution (DynamoDB)**:
```
PK: STORY#{storyId}
SK: PAGE#{pageNumber}

Query all pages:
  KeyConditionExpression: PK = STORY#{storyId}
```

**Solution (RDS)**:
```sql
SELECT * FROM story_pages
WHERE story_id = '123'
ORDER BY page_number;
```

### Challenge 10: Avatar/Cover Image Generation Queue

**Problem**:
- Image generation takes 10-30 seconds
- Can't block HTTP request

**Solution**:
1. Client: POST /stories (returns 202 Accepted)
2. Lambda: Write to DynamoDB with status='pending'
3. Lambda: Send message to SQS image-generation-queue
4. Consumer Lambda: Generate image, upload to S3, update DynamoDB
5. Client: Poll GET /stories/{id} until status='complete'

**Better Solution**: WebSocket or SSE for real-time updates

---

## 6. Terraform Infrastructure Plan

### 6.1 Terraform Structure

```
terraform/
├── environments/
│   ├── dev/
│   │   ├── main.tf
│   │   ├── terraform.tfvars
│   │   └── backend.tf
│   ├── staging/
│   │   └── ...
│   └── prod/
│       └── ...
├── modules/
│   ├── api-gateway/
│   │   ├── main.tf
│   │   ├── variables.tf
│   │   └── outputs.tf
│   ├── lambda/
│   ├── dynamodb/
│   ├── s3/
│   ├── cloudfront/
│   ├── cognito/
│   ├── sqs/
│   ├── kinesis/
│   └── monitoring/
├── global/
│   ├── iam.tf           # IAM roles/policies
│   ├── secrets.tf       # Secrets Manager
│   └── route53.tf       # DNS
└── README.md
```

### 6.2 Key Terraform Modules

**Module: Cognito User Pool**
```hcl
resource "aws_cognito_user_pool" "main" {
  name = "dreamgoat-${var.environment}"

  username_attributes = ["email"]

  schema {
    name                = "family_group_id"
    attribute_data_type = "String"
    mutable             = true
  }

  password_policy {
    minimum_length    = 8
    require_uppercase = true
    require_numbers   = true
  }

  account_recovery_setting {
    recovery_mechanism {
      name     = "verified_email"
      priority = 1
    }
  }
}

resource "aws_cognito_identity_provider" "google" {
  user_pool_id  = aws_cognito_user_pool.main.id
  provider_name = "Google"
  provider_type = "Google"

  provider_details = {
    client_id     = var.google_client_id
    client_secret = var.google_client_secret
    authorize_scopes = "email profile openid"
  }
}
```

**Module: DynamoDB Table**
```hcl
resource "aws_dynamodb_table" "main" {
  name         = "dreamgoat-${var.environment}"
  billing_mode = "PAY_PER_REQUEST"

  hash_key  = "PK"
  range_key = "SK"

  attribute {
    name = "PK"
    type = "S"
  }

  attribute {
    name = "SK"
    type = "S"
  }

  attribute {
    name = "GSI1PK"
    type = "S"
  }

  attribute {
    name = "GSI1SK"
    type = "S"
  }

  global_secondary_index {
    name            = "GSI1"
    hash_key        = "GSI1PK"
    range_key       = "GSI1SK"
    projection_type = "ALL"
  }

  point_in_time_recovery {
    enabled = var.environment == "prod"
  }

  tags = {
    Environment = var.environment
    Project     = "dreamgoat"
  }
}
```

**Module: Lambda Functions**
```hcl
resource "aws_lambda_function" "api_handler" {
  function_name = "dreamgoat-api-${var.environment}"
  role          = aws_iam_role.lambda.arn
  handler       = "index.handler"
  runtime       = "nodejs20.x"
  timeout       = 30
  memory_size   = 1024

  filename         = var.lambda_zip_path
  source_code_hash = filebase64sha256(var.lambda_zip_path)

  environment {
    variables = {
      DYNAMODB_TABLE = aws_dynamodb_table.main.name
      SECRETS_ARN    = aws_secretsmanager_secret.api_keys.arn
      ENVIRONMENT    = var.environment
    }
  }

  tracing_config {
    mode = "Active"
  }
}
```

**Module: API Gateway**
```hcl
resource "aws_apigatewayv2_api" "main" {
  name          = "dreamgoat-api-${var.environment}"
  protocol_type = "HTTP"

  cors_configuration {
    allow_origins = var.allowed_origins
    allow_methods = ["GET", "POST", "PUT", "DELETE", "OPTIONS"]
    allow_headers = ["content-type", "authorization"]
    max_age       = 300
  }
}

resource "aws_apigatewayv2_authorizer" "cognito" {
  api_id          = aws_apigatewayv2_api.main.id
  authorizer_type = "JWT"
  identity_sources = ["$request.header.Authorization"]
  name            = "cognito-authorizer"

  jwt_configuration {
    audience = [aws_cognito_user_pool_client.main.id]
    issuer   = "https://cognito-idp.${var.region}.amazonaws.com/${aws_cognito_user_pool.main.id}"
  }
}
```

**Module: S3 + CloudFront**
```hcl
resource "aws_s3_bucket" "story_covers" {
  bucket = "dreamgoat-story-covers-${var.environment}"
}

resource "aws_s3_bucket_public_access_block" "story_covers" {
  bucket = aws_s3_bucket.story_covers.id

  block_public_acls       = true
  block_public_policy     = true
  ignore_public_acls      = true
  restrict_public_buckets = true
}

resource "aws_cloudfront_distribution" "cdn" {
  origin {
    domain_name = aws_s3_bucket.story_covers.bucket_regional_domain_name
    origin_id   = "S3-story-covers"

    s3_origin_config {
      origin_access_identity = aws_cloudfront_origin_access_identity.main.cloudfront_access_identity_path
    }
  }

  enabled             = true
  is_ipv6_enabled     = true
  default_root_object = "index.html"

  default_cache_behavior {
    allowed_methods  = ["GET", "HEAD", "OPTIONS"]
    cached_methods   = ["GET", "HEAD"]
    target_origin_id = "S3-story-covers"

    forwarded_values {
      query_string = false
      cookies {
        forward = "none"
      }
    }

    viewer_protocol_policy = "redirect-to-https"
    min_ttl                = 0
    default_ttl            = 86400
    max_ttl                = 31536000
  }

  restrictions {
    geo_restriction {
      restriction_type = "none"
    }
  }

  viewer_certificate {
    cloudfront_default_certificate = true
  }
}
```

### 6.3 Deployment Pipeline

**GitHub Actions Workflow** (.github/workflows/deploy.yml):
```yaml
name: Deploy to AWS

on:
  push:
    branches: [main, develop]

jobs:
  terraform:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v3

      - name: Configure AWS Credentials
        uses: aws-actions/configure-aws-credentials@v2
        with:
          aws-access-key-id: ${{ secrets.AWS_ACCESS_KEY_ID }}
          aws-secret-access-key: ${{ secrets.AWS_SECRET_ACCESS_KEY }}
          aws-region: us-east-1

      - name: Setup Terraform
        uses: hashicorp/setup-terraform@v2

      - name: Terraform Init
        run: terraform init
        working-directory: terraform/environments/${{ env.ENVIRONMENT }}

      - name: Terraform Plan
        run: terraform plan
        working-directory: terraform/environments/${{ env.ENVIRONMENT }}

      - name: Terraform Apply
        if: github.ref == 'refs/heads/main'
        run: terraform apply -auto-approve
        working-directory: terraform/environments/${{ env.ENVIRONMENT }}

  deploy-lambda:
    needs: terraform
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v3

      - name: Setup Node.js
        uses: actions/setup-node@v3
        with:
          node-version: 20

      - name: Install Dependencies
        run: npm ci
        working-directory: backend

      - name: Build
        run: npm run build
        working-directory: backend

      - name: Package Lambda
        run: zip -r lambda.zip .
        working-directory: backend/dist

      - name: Deploy to Lambda
        run: |
          aws lambda update-function-code \
            --function-name dreamgoat-api-${{ env.ENVIRONMENT }} \
            --zip-file fileb://lambda.zip
```

---

## 7. Git Repository Structure

### 7.1 Monorepo Structure (Recommended)

```
dreamgoat/
├── .github/
│   └── workflows/
│       ├── deploy-backend.yml
│       ├── deploy-frontend.yml
│       └── terraform.yml
├── frontend/              # Next.js or Vite web app
│   ├── src/
│   │   ├── app/          # Next.js app router
│   │   ├── components/
│   │   ├── hooks/
│   │   ├── lib/
│   │   ├── services/     # API client
│   │   ├── store/        # Zustand stores
│   │   └── types/
│   ├── public/
│   ├── package.json
│   └── tsconfig.json
├── backend/               # Lambda functions
│   ├── src/
│   │   ├── functions/
│   │   │   ├── api/
│   │   │   ├── story-generator/
│   │   │   ├── image-generator/
│   │   │   └── analytics/
│   │   ├── lib/
│   │   │   ├── db/       # DynamoDB helpers
│   │   │   ├── auth/     # Cognito helpers
│   │   │   └── ai/       # OpenAI/Anthropic clients
│   │   ├── types/
│   │   └── utils/
│   ├── package.json
│   └── tsconfig.json
├── terraform/             # Infrastructure as Code
│   ├── modules/
│   ├── environments/
│   └── global/
├── mobile/                # Existing React Native app (legacy)
│   └── ...
├── shared/                # Shared types/utils
│   ├── types/
│   └── constants/
├── docs/
│   ├── API.md
│   ├── DEPLOYMENT.md
│   └── MIGRATION.md
├── package.json           # Root package.json (workspaces)
├── turbo.json             # Turborepo config (optional)
└── README.md
```

### 7.2 Branch Strategy

**Git Flow**:
- `main` - Production (auto-deploys to prod)
- `develop` - Development (auto-deploys to dev)
- `feature/*` - Feature branches
- `bugfix/*` - Bug fixes
- `hotfix/*` - Production hotfixes

**Deployment Mapping**:
- PR to `develop` → Deploy to dev environment
- PR to `main` → Deploy to staging → Manual approval → Deploy to prod

### 7.3 Commit Guidelines

**Conventional Commits**:
```
feat(api): add story generation endpoint
fix(auth): resolve Cognito token expiration
docs(readme): update deployment instructions
chore(deps): upgrade OpenAI SDK to v4.90
refactor(db): optimize DynamoDB query patterns
test(stories): add story creation integration tests
```

---

## 8. Migration Phases

### Phase 0: Preparation (Week 1-2)
- [ ] Set up AWS account and billing alerts
- [ ] Create GitHub repository
- [ ] Set up Terraform state backend (S3 + DynamoDB lock)
- [ ] Configure development environment
- [ ] Set up CI/CD pipeline skeletons

### Phase 1: Infrastructure Foundation (Week 3-4)
- [ ] Terraform: Cognito User Pool
- [ ] Terraform: DynamoDB tables (dev)
- [ ] Terraform: S3 buckets + CloudFront
- [ ] Terraform: Secrets Manager
- [ ] Test infrastructure provisioning

### Phase 2: Backend API (Week 5-8)
- [ ] Set up Lambda functions structure
- [ ] Implement API Gateway routes
- [ ] Implement authentication (Cognito)
- [ ] Implement family management endpoints
- [ ] Implement child management endpoints
- [ ] Implement story element endpoints (characters/settings/scenes)
- [ ] Implement story CRUD endpoints
- [ ] Implement story page generation
- [ ] Integration tests for all endpoints

### Phase 3: AI Integration (Week 9-10)
- [ ] Migrate story generation logic to Lambda
- [ ] Implement SQS queues for async jobs
- [ ] Implement image generation pipeline
- [ ] Implement title generation pipeline
- [ ] Test AI provider failover (OpenAI → Claude → Grok)
- [ ] Optimize prompts for cost

### Phase 4: Frontend Development (Week 11-16)
- [ ] Set up Next.js project
- [ ] Migrate UI components (React Native → React Web)
- [ ] Implement authentication flow (Cognito SDK)
- [ ] Implement family management screens
- [ ] Implement child management screens
- [ ] Implement story creation wizard
- [ ] Implement story reading interface
- [ ] Implement story library
- [ ] Implement real-time story generation (SSE)
- [ ] Responsive design (mobile, tablet, desktop)

### Phase 5: Data Migration (Week 17)
- [ ] Export data from SQLite
- [ ] Transform data to DynamoDB format
- [ ] Batch write to DynamoDB
- [ ] Validate data integrity
- [ ] Migrate images to S3
- [ ] Test with production data

### Phase 6: Analytics & BI (Week 18-19)
- [ ] Set up Kinesis Data Streams
- [ ] Implement event tracking in frontend
- [ ] Implement analytics ingestion Lambda
- [ ] Set up S3 data lake
- [ ] Configure AWS Glue crawler
- [ ] Create Athena queries
- [ ] Build QuickSight dashboards
- [ ] Test end-to-end analytics pipeline

### Phase 7: Testing & Optimization (Week 20-21)
- [ ] Performance testing (load test with Artillery/k6)
- [ ] Security audit (OWASP top 10)
- [ ] Cost optimization review
- [ ] Lambda cold start optimization
- [ ] DynamoDB query optimization
- [ ] CloudFront caching tuning
- [ ] User acceptance testing (UAT)

### Phase 8: Production Launch (Week 22-23)
- [ ] Deploy to staging environment
- [ ] Staging smoke tests
- [ ] Deploy to production environment
- [ ] Monitor CloudWatch metrics
- [ ] Monitor error rates
- [ ] User onboarding and training
- [ ] Marketing and launch

### Phase 9: Post-Launch (Week 24+)
- [ ] Monitor analytics dashboards
- [ ] Collect user feedback
- [ ] Iterate on features
- [ ] Optimize costs based on actual usage
- [ ] Scale infrastructure as needed

---

## 9. Critical Decisions Needed

### Decision 1: Database Choice
**Options**:
- A) DynamoDB (serverless, scalable, NoSQL)
- B) RDS PostgreSQL (relational, familiar, higher cost)

**Recommendation**: DynamoDB for cost and scale, unless complex joins are critical

### Decision 2: Frontend Framework
**Options**:
- A) Next.js 15 (SSR, SEO, full-stack)
- B) Vite + React (SPA, simpler, faster dev)

**Recommendation**: Next.js for SEO and future marketing pages

### Decision 3: Real-Time Strategy
**Options**:
- A) WebSockets (bi-directional, complex)
- B) Server-Sent Events (one-way, simpler)
- C) Polling (simple, higher latency)

**Recommendation**: SSE for story generation, upgrade to WebSockets later if needed

### Decision 4: Monorepo vs Multi-Repo
**Options**:
- A) Monorepo (single repo, shared code, simpler CI/CD)
- B) Multi-repo (separate repos for frontend/backend/infra)

**Recommendation**: Monorepo with Turborepo or Nx

### Decision 5: Cost Management Strategy
**Options**:
- A) Free tier only (limited features)
- B) Pay-as-you-go (scale with usage)
- C) Reserved capacity (predictable costs)

**Recommendation**: Pay-as-you-go with strict budget alerts initially

---

## 10. Estimated Costs (Monthly)

### Development Environment
- **Lambda**: $5 (low traffic)
- **DynamoDB**: $2 (25 GB storage, 1M reads/writes)
- **S3**: $1 (10 GB storage, 100k requests)
- **CloudFront**: $1 (1 GB transfer)
- **Cognito**: Free (< 50k MAU)
- **API Gateway**: $3 (1M requests)
- **Secrets Manager**: $0.40 (1 secret)
- **AI APIs**: $50 (100 stories/month)
- **Total**: ~$60-70/month

### Production Environment (1000 active users)
- **Lambda**: $50 (1M invocations)
- **DynamoDB**: $25 (100 GB storage, 10M reads/writes)
- **S3**: $5 (50 GB storage, 1M requests)
- **CloudFront**: $10 (100 GB transfer)
- **Cognito**: Free (< 50k MAU)
- **API Gateway**: $35 (10M requests)
- **Kinesis**: $20 (analytics streaming)
- **Secrets Manager**: $0.40
- **AI APIs**: $500-1000 (10k stories/month @ $0.05-0.10/story)
- **Total**: ~$650-1150/month

### Cost Optimization Strategies
1. Use Claude Haiku for simple tasks ($0.001 vs $0.005 per 1k tokens)
2. Cache AI responses in DynamoDB (TTL 24 hours)
3. Compress images before S3 upload
4. Use CloudFront caching aggressively
5. Rate limit story generation (10/day per family)
6. Implement lazy loading for images
7. Use Lambda provisioned concurrency only for critical paths

---

## Summary

**Migration is HIGHLY FEASIBLE** because:
✅ Already React/TypeScript (not native Swift)
✅ Clean data models and architecture
✅ Business logic is portable
✅ Modern tech stack (React Native → React Web is straightforward)

**Key Risks**:
⚠️ AI API costs can escalate quickly
⚠️ Real-time story generation requires careful UX design
⚠️ Multi-tenancy security must be airtight
⚠️ DynamoDB query patterns require upfront planning

**Recommended Next Steps**:
1. Set up AWS account and Terraform backend
2. Build minimal API (auth + family + children endpoints)
3. Build minimal frontend (login + family creation)
4. Implement ONE story creation flow end-to-end
5. Test with real users, iterate
6. Scale incrementally

**Timeline**: 22-24 weeks (5-6 months) for full migration with 1-2 engineers

Let me know which decisions you'd like to discuss further!
