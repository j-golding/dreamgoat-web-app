# DreamGoat Terraform Infrastructure

This directory contains Infrastructure as Code (IaC) for the DreamGoat web application using Terraform.

## Structure

```
terraform/
├── modules/               # Reusable Terraform modules
│   ├── cognito/          # AWS Cognito User Pool for authentication
│   ├── dynamodb/         # DynamoDB single-table design
│   ├── s3/               # S3 buckets for file storage
│   └── cloudfront/       # CloudFront CDN for image delivery
└── environments/          # Environment-specific configurations
    └── dev/              # Development environment
```

## Prerequisites

1. **AWS Account**
   - Create an AWS account at https://aws.amazon.com
   - Set up billing alerts
   - Create an IAM user with AdministratorAccess

2. **AWS CLI**
   ```bash
   brew install awscli  # macOS
   aws configure        # Enter your credentials
   ```

3. **Terraform**
   ```bash
   brew install terraform  # macOS
   terraform version       # Should be >= 1.0
   ```

4. **Google OAuth Credentials**
   - Go to https://console.cloud.google.com/apis/credentials
   - Create OAuth 2.0 Client ID
   - Add authorized redirect URIs:
     - `http://localhost:5173/auth/callback` (dev)
     - `https://dreamgoat-dev.auth.us-east-1.amazoncognito.com/oauth2/idpresponse`
   - Note your Client ID and Client Secret

## Setup

### 1. Configure Variables

```bash
cd terraform/environments/dev
cp terraform.tfvars.example terraform.tfvars
```

Edit `terraform.tfvars` and add your values:
```hcl
google_client_id     = "YOUR_GOOGLE_CLIENT_ID"
google_client_secret = "YOUR_GOOGLE_CLIENT_SECRET"
```

### 2. Initialize Terraform

```bash
terraform init
```

This will download the AWS provider and initialize the backend.

### 3. Plan Infrastructure

```bash
terraform plan
```

Review the resources that will be created:
- Cognito User Pool
- DynamoDB table
- S3 buckets (story covers, avatars)
- CloudFront distribution

### 4. Deploy Infrastructure

```bash
terraform apply
```

Type `yes` when prompted. This will create:
- **Cognito**: User authentication with Google OAuth
- **DynamoDB**: Single-table design for all app data
- **S3**: Buckets for images and avatars
- **CloudFront**: CDN for fast image delivery

### 5. Get Outputs

After deployment, Terraform will output important values:

```bash
terraform output
```

You'll see:
- `cognito_user_pool_id` - Use this in your frontend
- `cognito_user_pool_client_id` - Use this in your frontend
- `cognito_domain` - Cognito hosted UI domain
- `dynamodb_table_name` - DynamoDB table name
- `cloudfront_domain` - CDN domain for images

### 6. Save Outputs to .env

Create a `.env.local` file in the frontend directory:

```bash
cd ../../frontend
cat > .env.local << EOF
VITE_AWS_REGION=us-east-1
VITE_COGNITO_USER_POOL_ID=$(cd ../terraform/environments/dev && terraform output -raw cognito_user_pool_id)
VITE_COGNITO_CLIENT_ID=$(cd ../terraform/environments/dev && terraform output -raw cognito_user_pool_client_id)
VITE_COGNITO_DOMAIN=$(cd ../terraform/environments/dev && terraform output -raw cognito_domain)
VITE_DYNAMODB_TABLE=$(cd ../terraform/environments/dev && terraform output -raw dynamodb_table_name)
VITE_CLOUDFRONT_DOMAIN=$(cd ../terraform/environments/dev && terraform output -raw cloudfront_domain)
EOF
```

## Estimated Costs

### Development Environment (Low Traffic)
- **Cognito**: Free (< 50k MAU)
- **DynamoDB**: ~$2/month (Pay-per-request)
- **S3**: ~$1/month (10 GB storage)
- **CloudFront**: ~$1/month (1 GB transfer)
- **Total**: ~$4/month (excluding AI API costs)

### AI Costs (Separate)
- Story generation: ~$0.076 per story
- 42 stories/month per family = ~$3.20/month
- Fits within £2.50 budget

## Destroying Infrastructure

To delete all resources (useful for dev):

```bash
cd terraform/environments/dev
terraform destroy
```

**WARNING**: This will permanently delete all data!

## Next Steps

1. Deploy infrastructure: `terraform apply`
2. Copy outputs to frontend `.env.local`
3. Start frontend: `cd ../../frontend && npm run dev`
4. Test authentication flow

## Troubleshooting

### Error: Bucket name already exists
S3 bucket names are globally unique. Change the bucket names in `modules/s3/main.tf`:
```hcl
bucket = "dreamgoat-story-covers-${var.environment}-YOURNAME"
```

### Error: Cognito domain already exists
Change the domain in `modules/cognito/main.tf`:
```hcl
domain = "dreamgoat-${var.environment}-YOURNAME"
```

### Error: Invalid Google OAuth credentials
1. Verify your Client ID and Secret
2. Check authorized redirect URIs in Google Console
3. Ensure Cognito domain is added to Google OAuth redirect URIs

## References

- [Terraform AWS Provider](https://registry.terraform.io/providers/hashicorp/aws/latest/docs)
- [AWS Cognito Documentation](https://docs.aws.amazon.com/cognito/)
- [DynamoDB Single-Table Design](https://aws.amazon.com/blogs/compute/creating-a-single-table-design-with-amazon-dynamodb/)
