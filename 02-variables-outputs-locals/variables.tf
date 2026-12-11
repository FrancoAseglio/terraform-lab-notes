# Input variables: the parameters of this configuration.
# Each one has a type; some have a default, some have validation rules.

variable "app_name" {
  description = "Short name of the application, used in every generated name."
  type        = string
  default     = "items"

  validation {
    condition     = can(regex("^[a-z][a-z0-9-]{2,15}$", var.app_name))
    error_message = "app_name must be 3-16 characters: lowercase letters, digits and dashes, starting with a letter."
  }
}

variable "environment" {
  description = "Deployment environment."
  type        = string
  # No default: Terraform asks for it if no other source sets it.

  validation {
    condition     = contains(["dev", "prod"], var.environment)
    error_message = "environment must be \"dev\" or \"prod\"."
  }
}

variable "replicas" {
  description = "How many app instances to run."
  type        = number
  default     = 1

  validation {
    condition     = var.replicas >= 1 && var.replicas <= 5
    error_message = "replicas must be between 1 and 5."
  }
}

variable "ports" {
  description = "Port of each component on the host."
  type        = map(number)
  default = {
    app           = 3000
    mongo_express = 8081
  }
}

variable "features" {
  description = "Feature switches. Attributes marked optional() get a default when left out."
  type = object({
    debug     = optional(bool, false)
    log_level = optional(string, "info")
    swagger   = optional(bool, true)
  })
  default = {}
}

variable "db_password" {
  description = "Database password. Marked sensitive: hidden in plan and apply output."
  type        = string
  sensitive   = true
  default     = "change-me-local-only"
}
