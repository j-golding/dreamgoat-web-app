# Terraform backend configuration
# This stores the Terraform state in S3 with DynamoDB locking
# You'll need to create these resources manually first, or use local backend initially

# Uncomment after creating S3 bucket and DynamoDB table
# terraform {
#   backend "s3" {
#     bucket         = "dreamgoat-terraform-state"
#     key            = "dev/terraform.tfstate"
#     region         = "us-east-1"
#     dynamodb_table = "dreamgoat-terraform-locks"
#     encrypt        = true
#   }
# }

# Use local backend for now
terraform {
  backend "local" {
    path = "terraform.tfstate"
  }
}
