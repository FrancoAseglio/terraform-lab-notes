variable "name" {
  description = "Container name."
  type        = string
}

variable "image" {
  description = "Image to pull (e.g. mongo-express:1.0). Ignored when build_context is set."
  type        = string
  default     = null
}

variable "build_context" {
  description = "Directory with a Dockerfile. When set, the image is built from it instead of pulled."
  type        = string
  default     = null
}

variable "network_id" {
  description = "Docker network to join."
  type        = string
}

variable "internal_port" {
  type = number
}

variable "external_port" {
  description = "Host port. null = do not publish."
  type        = number
  default     = null
}

variable "env" {
  description = "Environment variables as a map; the module turns them into KEY=value."
  type        = map(string)
  default     = {}
}

variable "labels" {
  description = "Docker labels added to the container."
  type        = map(string)
  default     = {}
}
