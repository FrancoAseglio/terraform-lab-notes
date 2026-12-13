# Step 3: copy into network/:  cp ../snippets/backend.tf .
#
# An empty backend block plus a `key`: the rest comes from ../s3.hcl at init.
# Each configuration needs its own key, or they would overwrite each other's state.

terraform {
  backend "s3" {
    key = "network/terraform.tfstate"
  }
}
