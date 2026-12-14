variable "region" {
  type    = string
  default = "eu-south-1"
}

variable "project" {
  type    = string
  default = "items"
}

variable "environment" {
  type    = string
  default = "dev"

  validation {
    condition     = contains(["dev", "prod"], var.environment)
    error_message = "environment must be \"dev\" or \"prod\"."
  }
}

variable "vpc_cidr" {
  type    = string
  default = "10.20.0.0/16"
}

variable "azs" {
  description = "Availability zones to spread subnets over."
  type        = list(string)
  default     = ["eu-south-1a", "eu-south-1b"]
}

variable "admin_cidr" {
  description = "Only this range may reach the app's admin port."
  type        = string
  default     = "10.0.0.0/8"
}
