# Backend settings shared by every configuration in this lab (partial configuration).
# Used with:  terraform init -backend-config=../s3.hcl
#
# Points the standard S3 backend at a local S3-compatible server (SeaweedFS).
# Against real AWS you would keep only bucket, region and use_lockfile:
# the endpoint and every skip_* line exist only because this is not AWS.

bucket       = "tfstate"
region       = "us-east-1"
use_lockfile = true # lock with a .tflock object next to the state (Terraform 1.10+)

endpoints = {
  s3 = "http://localhost:8333"
}
use_path_style              = true
skip_credentials_validation = true
skip_requesting_account_id  = true
skip_metadata_api_check     = true
skip_region_validation      = true
