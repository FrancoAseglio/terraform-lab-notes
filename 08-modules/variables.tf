variable "environment" {
  type    = string
  default = "dev"
}

variable "app_port" {
  type    = number
  default = 3000
}

variable "mongo_express_port" {
  type    = number
  default = 8081
}

variable "mongo_express_password" {
  description = "Local demo password. Change it; do not reuse it anywhere real."
  type        = string
  sensitive   = true
  default     = "change-me-local-only"
}
