variable "project" {
  description = "Prefix for every Docker object this lab creates."
  type        = string
  default     = "tflab"
}

variable "app_port" {
  description = "Host port for the app."
  type        = number
  default     = 3000
}

variable "mongo_express_port" {
  description = "Host port for Mongo Express."
  type        = number
  default     = 8081
}

variable "expose_mongo" {
  description = "Publish MongoDB on the host (27017). Off by default: only the app needs it. Step 5 turns it on."
  type        = bool
  default     = false
}

variable "mongo_express_user" {
  type    = string
  default = "admin"
}

variable "mongo_express_password" {
  description = "Local demo password. Change it; do not reuse it anywhere real."
  type        = string
  sensitive   = true
  default     = "change-me-local-only"
}
