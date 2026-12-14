# =============================================================================
# scan-me/main.tf  -  deliberately INSECURE AWS code. NEVER APPLY IT.
# =============================================================================
# Used only in Step 5, as input for a static scanner:
#   docker run --rm -v "$PWD/scan-me":/src aquasec/trivy:<version> config /src
#
# A scanner reads the code. It needs no AWS account, no credentials and no
# terraform init. Count how many of the problems below it finds.
# =============================================================================

terraform {
  required_providers {
    aws = {
      source  = "hashicorp/aws"
      version = "~> 6.0"
    }
  }
}

# A bucket for state or backups: no encryption settings, no versioning,
# no public access block.
resource "aws_s3_bucket" "backups" {
  bucket = "my-company-backups"
}

# SSH open to the whole internet.
resource "aws_security_group" "admin" {
  name        = "admin"
  description = "Admin access"

  ingress {
    description = "SSH"
    from_port   = 22
    to_port     = 22
    protocol    = "tcp"
    cidr_blocks = ["0.0.0.0/0"]
  }

  egress {
    from_port   = 0
    to_port     = 0
    protocol    = "-1"
    cidr_blocks = ["0.0.0.0/0"]
  }
}

# A database that is public, unencrypted, and has its password in the code.
resource "aws_db_instance" "main" {
  identifier          = "main"
  engine              = "postgres"
  instance_class      = "db.t4g.micro"
  allocated_storage   = 20
  username            = "admin"
  password            = "SuperSecret123!"
  publicly_accessible = true
  storage_encrypted   = false
  skip_final_snapshot = true
}
