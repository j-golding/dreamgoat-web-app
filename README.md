# DreamGoat - AI-Powered Story Generation for Children

A web application that helps families create magical, personalized stories for children using AI. Migrated from React Native to a web-based platform with AWS cloud infrastructure.

## Project Status: Week 1 Complete ✅

**Current Phase**: Authentication & Infrastructure Setup
**Next Phase**: Family Management (Week 2)

### Week 1 Achievements
- ✅ Monorepo structure with workspaces
- ✅ Vite + React + TypeScript + Tailwind CSS frontend
- ✅ Terraform infrastructure modules (Cognito, DynamoDB, S3, CloudFront)
- ✅ AWS Cognito authentication with Google OAuth
- ✅ Auth screens (Welcome, Sign In, OAuth Callback)
- ✅ Zustand state management
- ✅ Protected routes with React Router
- ✅ Demo mode for local testing

## Project Structure

```
dreamgoat/
├── frontend/              # Vite + React web application
├── backend/               # AWS Lambda functions (TBD Week 3+)
├── terraform/             # Infrastructure as Code
│   ├── modules/          # Reusable Terraform modules
│   └── environments/     # Environment-specific configs
├── mobile-codebase/       # Original React Native app (reference)
├── shared/                # Shared types/constants
├── docs/                  # Documentation
├── MIGRATION_PLAN.md     # Comprehensive migration plan
└── MIGRATION_CHALLENGES.md # Critical issues & solutions
```

## Tech Stack

### Frontend
- **React 19** + **TypeScript 5.8**
- **Vite** - Fast dev server & build tool
- **Tailwind CSS 4** - Styling
- **Zustand** - State management
- **React Router** - Client-side routing

### Backend (AWS)
- **Cognito** - User authentication
- **DynamoDB** - NoSQL database (single-table design)
- **S3** - File storage (images, avatars)
- **CloudFront** - CDN for image delivery
- **Lambda** - Serverless compute (Week 3+)
- **API Gateway** - REST API (Week 3+)

### Infrastructure
- **Terraform** - Infrastructure as Code
- **GitHub Actions** - CI/CD (TBD)

## Quick Start

### Prerequisites
- Node.js 18+
- AWS CLI configured with credentials
- Terraform 1.0+
- Git

### 1. Clone Repository

```bash
git clone git@github.com:j-golding/dreamgoat-web-app.git
cd dreamgoat-web-app
```

### 2. Install Dependencies

```bash
npm install
```

This will install dependencies for all workspaces (frontend, backend, shared).

### 3. Run Frontend (Demo Mode)

```bash
npm run dev
```

Open [http://localhost:5173](http://localhost:5173) and click "Demo Sign In" to test without AWS.

### 4. Deploy Infrastructure (Optional)

See [terraform/README.md](terraform/README.md) for detailed instructions.

```bash
cd terraform/environments/dev
cp terraform.tfvars.example terraform.tfvars
# Edit terraform.tfvars with your Google OAuth credentials
terraform init
terraform apply
```

## Features

### Current (Week 1)
- User authentication via Google OAuth (Cognito)
- Demo sign-in for local testing
- Session persistence
- Protected routes

### Upcoming

**Week 2**: Family Management
- Create/join family groups
- Invite code system (6-char codes)
- Max 5 members per family
- Child management (name, age, pronouns)

**Week 3-4**: Story Creation
- Story element management (characters, settings, scenes)
- AI story generation (OpenAI GPT-4o)
- Branching narratives (3-4 choices per page)
- Cover image generation
- Age-appropriate content (6 age groups: 2-3, 4-5, 6-7, 8-9, 10-11, 12+)

**Week 5-6**: Story Library & Polish
- Story library with filtering
- Reading interface
- Real-time story generation (WebSockets or SSE)
- Rate limiting (42 stories/month per family)

**Week 7-8**: Analytics & Launch
- Kinesis data streaming
- QuickSight dashboards
- 43 analytics metrics
- Production deployment

## Cost Management

**Subscription Model**: £4.99/month per family
**Target Margin**: 50% (£2.50 cost budget)

### Story Limit
- **AI cost per story**: ~$0.076 USD
- **Stories/month**: 42 (fits within £2.50 budget)
- **Rate**: ~10 stories/week, 1-2 stories/day

### AWS Costs (Estimated)
- **Dev**: $4-10/month (Cognito free, DynamoDB/S3 minimal)
- **Prod** (1000 users): $650-1150/month
  - Cognito: Free (< 50k MAU)
  - DynamoDB: $25
  - S3 + CloudFront: $15
  - Lambda + API Gateway: $85
  - AI APIs: $500-1000 (biggest cost)

## Documentation

- [MIGRATION_PLAN.md](MIGRATION_PLAN.md) - Complete migration strategy
- [MIGRATION_CHALLENGES.md](MIGRATION_CHALLENGES.md) - Critical issues & solutions
- [frontend/README.md](frontend/README.md) - Frontend setup & development
- [terraform/README.md](terraform/README.md) - Infrastructure deployment

## Development Workflow

### Running Locally

```bash
# Frontend only (demo mode)
npm run dev

# Frontend + watch mode
cd frontend && npm run dev
```

### Building for Production

```bash
npm run build
```

### Linting

```bash
npm run lint
```

## Environment Variables

### Frontend (.env.local)
```env
VITE_AWS_REGION=us-east-1
VITE_COGNITO_USER_POOL_ID=<from terraform>
VITE_COGNITO_CLIENT_ID=<from terraform>
VITE_COGNITO_DOMAIN=<from terraform>
VITE_DYNAMODB_TABLE=<from terraform>
VITE_CLOUDFRONT_DOMAIN=<from terraform>
```

### Terraform (terraform.tfvars)
```hcl
google_client_id     = "<from Google Console>"
google_client_secret = "<from Google Console>"
```

## Migration from React Native

This project is a web migration of the original React Native app. Key differences:

| React Native | Web |
|--------------|-----|
| SQLite local DB | AWS DynamoDB cloud DB |
| AsyncStorage | Zustand + localStorage |
| expo-auth-session | AWS Cognito OAuth |
| Expo FileSystem | AWS S3 + CloudFront |
| React Navigation | React Router |
| NativeWind | Tailwind CSS (same!) |

See [MIGRATION_PLAN.md](MIGRATION_PLAN.md) for full details.

## Timeline

- ✅ **Week 1** (Dec 4): Auth & Infrastructure
- ⏳ **Week 2** (Dec 11): Family Management
- **Week 3-4** (Dec 18): Story Creation
- **Week 5-6** (Jan 1): Library & Polish
- **Week 7-8** (Jan 15): Analytics & Launch

**Target Launch**: Late January 2025

## Contributing

This is a private project. For questions or issues, contact the development team.

## License

PRIVATE - All rights reserved

---

Built with ❤️ using Claude Code

Generated with [Claude Code](https://claude.com/claude-code)
