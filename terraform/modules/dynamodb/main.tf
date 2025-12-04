resource "aws_dynamodb_table" "main" {
  name         = var.table_name
  billing_mode = "PAY_PER_REQUEST" # On-demand pricing

  hash_key  = "PK"  # Partition key
  range_key = "SK"  # Sort key

  # Primary key attributes
  attribute {
    name = "PK"
    type = "S" # String
  }

  attribute {
    name = "SK"
    type = "S" # String
  }

  # GSI1 - For invite code lookups
  attribute {
    name = "GSI1PK"
    type = "S"
  }

  attribute {
    name = "GSI1SK"
    type = "S"
  }

  # GSI2 - For email lookups
  attribute {
    name = "GSI2PK"
    type = "S"
  }

  attribute {
    name = "GSI2SK"
    type = "S"
  }

  # Global Secondary Index 1 - Invite Code Lookup
  global_secondary_index {
    name            = "GSI1"
    hash_key        = "GSI1PK"
    range_key       = "GSI1SK"
    projection_type = "ALL"
  }

  # Global Secondary Index 2 - Email Lookup
  global_secondary_index {
    name            = "GSI2"
    hash_key        = "GSI2PK"
    range_key       = "GSI2SK"
    projection_type = "ALL"
  }

  # Point-in-time recovery (backups)
  point_in_time_recovery {
    enabled = var.environment == "prod" ? true : false
  }

  # Enable encryption at rest
  server_side_encryption {
    enabled = true
  }

  # TTL for temporary data (optional)
  ttl {
    attribute_name = "ttl"
    enabled        = true
  }

  # Deletion protection for production
  deletion_protection_enabled = var.environment == "prod" ? true : false

  tags = {
    Name = var.table_name
  }
}
