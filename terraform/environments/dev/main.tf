terraform {
  required_version = ">= 1.0"

  required_providers {
    aws = {
      source  = "hashicorp/aws"
      version = "~> 5.0"
    }
  }
}

provider "aws" {
  region = var.aws_region

  default_tags {
    tags = {
      Environment = var.environment
      Project     = "dreamgoat"
      ManagedBy   = "terraform"
    }
  }
}

# Cognito User Pool for authentication
module "cognito" {
  source = "../../modules/cognito"

  environment        = var.environment
  user_pool_name     = "dreamgoat-${var.environment}"
  google_client_id   = var.google_client_id
  google_client_secret = var.google_client_secret
  callback_urls      = var.callback_urls
  logout_urls        = var.logout_urls
}

# DynamoDB table for application data
module "dynamodb" {
  source = "../../modules/dynamodb"

  environment = var.environment
  table_name  = "dreamgoat-${var.environment}"
}

# S3 buckets for file storage
module "s3" {
  source = "../../modules/s3"

  environment = var.environment
}

# CloudFront CDN for image delivery
module "cloudfront" {
  source = "../../modules/cloudfront"

  environment     = var.environment
  s3_bucket_domain = module.s3.story_covers_bucket_domain
  s3_bucket_id    = module.s3.story_covers_bucket_id
}

# Outputs
output "cognito_user_pool_id" {
  value       = module.cognito.user_pool_id
  description = "Cognito User Pool ID"
}

output "cognito_user_pool_client_id" {
  value       = module.cognito.user_pool_client_id
  description = "Cognito User Pool Client ID"
}

output "cognito_domain" {
  value       = module.cognito.user_pool_domain
  description = "Cognito Hosted UI domain"
}

output "dynamodb_table_name" {
  value       = module.dynamodb.table_name
  description = "DynamoDB table name"
}

output "story_covers_bucket_name" {
  value       = module.s3.story_covers_bucket_name
  description = "S3 bucket for story covers"
}

output "cloudfront_domain" {
  value       = module.cloudfront.distribution_domain_name
  description = "CloudFront distribution domain"
}
