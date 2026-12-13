# Import blocks: bring objects that already exist under Terraform management.
# They are planned and reviewed like any other change, then applied.
# Once applied, an import block does nothing more and can be deleted.

variable "legacy_id" {
  description = "Full ID of the container created by hand: docker inspect -f '{{.Id}}' legacy-web"
  type        = string
  default     = ""
}

# Step 2: uncomment this block.
# import {
#   to = docker_volume.data
#   id = "legacy-data"
# }

# Step 3: uncomment this block.
# import {
#   to = docker_container.legacy
#   id = var.legacy_id
# }
