variable "environment" {
  type    = string
  default = "dev"
}

variable "users" {
  description = "Team members. The data every expression in this lab works on."
  type = list(object({
    name   = string
    role   = string
    active = bool
    email  = optional(string)
  }))
  default = [
    { name = "ana", role = "admin", active = true, email = "ana@example.com" },
    { name = "bruno", role = "dev", active = true, email = "bruno@example.com" },
    { name = "carla", role = "dev", active = false },
    { name = "diego", role = "ops", active = true, email = "diego@example.com" },
    { name = "elena", role = "admin", active = false, email = "elena@example.com" },
  ]
}

variable "vpc_cidr" {
  description = "Address range to split into subnets (Step 5)."
  type        = string
  default     = "10.20.0.0/16"
}

variable "upstreams" {
  description = "Backends for the generated nginx config (Step 4)."
  type        = map(number)
  default = {
    app           = 3000
    mongo-express = 8081
  }
}
