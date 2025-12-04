output "story_covers_bucket_name" {
  description = "Name of the story covers S3 bucket"
  value       = aws_s3_bucket.story_covers.id
}

output "story_covers_bucket_arn" {
  description = "ARN of the story covers S3 bucket"
  value       = aws_s3_bucket.story_covers.arn
}

output "story_covers_bucket_domain" {
  description = "Regional domain name of the story covers bucket"
  value       = aws_s3_bucket.story_covers.bucket_regional_domain_name
}

output "story_covers_bucket_id" {
  description = "ID of the story covers S3 bucket"
  value       = aws_s3_bucket.story_covers.id
}

output "avatars_bucket_name" {
  description = "Name of the avatars S3 bucket"
  value       = aws_s3_bucket.avatars.id
}

output "avatars_bucket_arn" {
  description = "ARN of the avatars S3 bucket"
  value       = aws_s3_bucket.avatars.arn
}
