# DreamGoat Frontend

Web application for DreamGoat - AI-powered story generation for children.

## Tech Stack

- **React 19** - UI library
- **TypeScript** - Type safety
- **Vite** - Build tool and dev server
- **Tailwind CSS** - Styling
- **Zustand** - State management
- **React Router** - Routing
- **AWS Cognito** - Authentication

## Prerequisites

- Node.js 18+ and npm
- AWS account with Cognito User Pool deployed (see `../terraform/`)

## Setup

### 1. Install Dependencies

```bash
npm install
```

### 2. Configure Environment Variables

Copy the example environment file:

```bash
cp .env.example .env.local
```

Edit `.env.local` with your AWS Cognito configuration from Terraform outputs:

```bash
# After running terraform apply in ../terraform/environments/dev/
# Run these commands to get the values:

cd ../terraform/environments/dev
terraform output cognito_user_pool_id
terraform output cognito_user_pool_client_id
terraform output cognito_domain
```

Then update `.env.local`:

```env
VITE_AWS_REGION=us-east-1
VITE_COGNITO_USER_POOL_ID=<from terraform output>
VITE_COGNITO_CLIENT_ID=<from terraform output>
VITE_COGNITO_DOMAIN=<from terraform output>
```

### 3. Start Development Server

```bash
npm run dev
```

Open [http://localhost:5173](http://localhost:5173) in your browser.

## Available Scripts

- `npm run dev` - Start development server with hot reload
- `npm run build` - Build for production
- `npm run preview` - Preview production build locally
- `npm run lint` - Run ESLint

## Project Structure

```
frontend/
├── src/
│   ├── components/        # Reusable UI components
│   │   ├── ui/           # Basic UI components (Modal, Button, etc.)
│   │   └── modals/       # Modal dialogs
│   ├── screens/          # Page-level components
│   │   └── auth/         # Authentication screens
│   ├── services/         # API and business logic services
│   │   └── authService.ts # Cognito authentication
│   ├── state/            # Zustand stores
│   │   └── authStore.ts  # Authentication state
│   ├── types/            # TypeScript type definitions
│   │   └── auth.ts       # Auth-related types
│   ├── lib/              # Utility libraries
│   ├── utils/            # Helper functions
│   ├── App.tsx           # Main app component with routing
│   ├── main.tsx          # App entry point
│   └── index.css         # Global styles (Tailwind)
├── public/               # Static assets
├── index.html            # HTML template
├── package.json          # Dependencies and scripts
├── tsconfig.json         # TypeScript configuration
├── vite.config.ts        # Vite configuration
└── .env.example          # Environment variables template
```

## Current Features (Week 1)

- ✅ Welcome screen
- ✅ Sign in with Google OAuth (via Cognito Hosted UI)
- ✅ Demo sign in (for testing without Cognito)
- ✅ OAuth callback handling
- ✅ Session persistence (localStorage)
- ✅ Protected routes
- ✅ Auth state management (Zustand)

## Upcoming Features (Week 2+)

- Family creation and management
- Child management
- Story element creation (characters, settings, scenes)
- Story generation flow
- Story library
- Real-time story generation with polling/WebSockets

## Authentication Flow

### Google OAuth (Production)

1. User clicks "Sign in with Google"
2. Redirects to Cognito Hosted UI
3. Cognito redirects to Google OAuth
4. User authorizes app
5. Google redirects back to Cognito
6. Cognito redirects to `/auth/callback?code=...`
7. Frontend exchanges code for tokens
8. Tokens stored in localStorage
9. User redirected to home or family setup

### Demo Mode (Development)

1. User clicks "Demo Sign In"
2. Mock user created without Cognito
3. User redirected to family setup

## Environment Variables

| Variable | Description | Example |
|----------|-------------|---------|
| `VITE_AWS_REGION` | AWS region | `us-east-1` |
| `VITE_COGNITO_USER_POOL_ID` | Cognito User Pool ID | `us-east-1_abcdefghi` |
| `VITE_COGNITO_CLIENT_ID` | Cognito App Client ID | `1234567890abcdefghij` |
| `VITE_COGNITO_DOMAIN` | Cognito domain prefix | `dreamgoat-dev` |
| `VITE_DYNAMODB_TABLE` | DynamoDB table name | `dreamgoat-dev` |
| `VITE_CLOUDFRONT_DOMAIN` | CloudFront CDN domain | `d1234567.cloudfront.net` |

## Troubleshooting

### "User Pool ID is empty"
Make sure `.env.local` exists and contains valid Cognito configuration. The file should NOT be committed to git.

### OAuth callback fails
1. Check that your Cognito callback URLs include `http://localhost:5173/auth/callback`
2. Verify Google OAuth credentials in Cognito
3. Check browser console for errors

### Vite dev server doesn't start
1. Delete `node_modules` and run `npm install` again
2. Check that port 5173 is not in use
3. Try `npm run dev -- --port 3000` to use a different port

## Next Steps

After Week 1 is complete and Cognito is working:

1. Test demo sign in flow
2. Deploy Cognito with Terraform
3. Test real Google OAuth flow
4. Move on to Week 2: Family Management

## Learn More

- [Vite Documentation](https://vitejs.dev/)
- [React Documentation](https://react.dev/)
- [Tailwind CSS](https://tailwindcss.com/)
- [AWS Cognito](https://docs.aws.amazon.com/cognito/)
- [Zustand](https://github.com/pmndrs/zustand)
