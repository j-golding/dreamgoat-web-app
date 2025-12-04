# S3 bucket for story cover images
resource "aws_s3_bucket" "story_covers" {
  bucket = "dreamgoat-story-covers-${var.environment}"

  tags = {
    Name = "dreamgoat-story-covers-${var.environment}"
  }
}

# Block public access by default
resource "aws_s3_bucket_public_access_block" "story_covers" {
  bucket = aws_s3_bucket.story_covers.id

  block_public_acls       = true
  block_public_policy     = true
  ignore_public_acls      = true
  restrict_public_buckets = true
}

# Enable versioning
resource "aws_s3_bucket_versioning" "story_covers" {
  bucket = aws_s3_bucket.story_covers.id

  versioning_configuration {
    status = "Enabled"
  }
}

# Enable server-side encryption
resource "aws_s3_bucket_server_side_encryption_configuration" "story_covers" {
  bucket = aws_s3_bucket.story_covers.id

  rule {
    apply_server_side_encryption_by_default {
      sse_algorithm = "AES256"
    }
  }
}

# Lifecycle policy to optimize costs
resource "aws_s3_bucket_lifecycle_configuration" "story_covers" {
  bucket = aws_s3_bucket.story_covers.id

  rule {
    id     = "delete-old-versions"
    status = "Enabled"

    noncurrent_version_expiration {
      noncurrent_days = 30
    }
  }

  rule {
    id     = "transition-to-glacier"
    status = var.environment == "prod" ? "Enabled" : "Disabled"

    transition {
      days          = 90
      storage_class = "GLACIER"
    }
  }
}

# CORS configuration for web app access
resource "aws_s3_bucket_cors_configuration" "story_covers" {
  bucket = aws_s3_bucket.story_covers.id

  cors_rule {
    allowed_headers = ["*"]
    allowed_methods = ["GET", "HEAD"]
    allowed_origins = ["*"] # Update this in production to specific domains
    expose_headers  = ["ETag"]
    max_age_seconds = 3000
  }
}

# S3 bucket for user/child avatars
resource "aws_s3_bucket" "avatars" {
  bucket = "dreamgoat-avatars-${var.environment}"

  tags = {
    Name = "dreamgoat-avatars-${var.environment}"
  }
}

# Block public access
resource "aws_s3_bucket_public_access_block" "avatars" {
  bucket = aws_s3_bucket.avatars.id

  block_public_acls       = true
  block_public_policy     = true
  ignore_public_acls      = true
  restrict_public_buckets = true
}

# Enable encryption
resource "aws_s3_bucket_server_side_encryption_configuration" "avatars" {
  bucket = aws_s3_bucket.avatars.id

  rule {
    apply_server_side_encryption_by_default {
      sse_algorithm = "AES256"
    }
  }
}

# CORS for avatars
resource "aws_s3_bucket_cors_configuration" "avatars" {
  bucket = aws_s3_bucket.avatars.id

  cors_rule {
    allowed_headers = ["*"]
    allowed_methods = ["GET", "HEAD", "PUT", "POST"]
    allowed_origins = ["*"] # Update in production
    expose_headers  = ["ETag"]
    max_age_seconds = 3000
  }
}

# Lifecycle policy for avatars
resource "aws_s3_bucket_lifecycle_configuration" "avatars" {
  bucket = aws_s3_bucket.avatars.id

  rule {
    id     = "delete-inactive-avatars"
    status = "Enabled"

    expiration {
      days = 365 # Delete avatars not accessed in 1 year
    }
  }
}
