# Layer 1 of defence: types and validation. Checked before anything is planned.

variable "site_name" {
  description = "DNS-style name of the site."
  type        = string
  default     = "items.lab.test"

  validation {
    condition     = can(regex("^[a-z0-9]([a-z0-9.-]*[a-z0-9])?$", var.site_name))
    error_message = "site_name must be lowercase letters, digits, dots and dashes."
  }
}

variable "environment" {
  type    = string
  default = "dev"

  validation {
    condition     = contains(["dev", "prod"], var.environment)
    error_message = "environment must be \"dev\" or \"prod\"."
  }
}

variable "port" {
  description = "Port the site listens on. Unprivileged ports only."
  type        = number
  default     = 8080

  validation {
    condition     = var.port >= 1024 && var.port <= 65535
    error_message = "port must be between 1024 and 65535."
  }
}

variable "tls" {
  type    = bool
  default = false
}

variable "upstreams" {
  description = "Backends: name => port."
  type        = map(number)
  default = {
    app = 3000
  }

  validation {
    condition     = alltrue([for p in values(var.upstreams) : p > 0 && p < 65536])
    error_message = "Every upstream port must be between 1 and 65535."
  }
}

# Declared but never used. Step 6's linter finds it; terraform validate does not.
variable "legacy_port" {
  type    = number
  default = 8000
}
