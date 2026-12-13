variable "name" {
  description = "Container name; the volume is called <name>-data."
  type        = string
}

variable "network_id" {
  type = string
}

variable "image" {
  type    = string
  default = "mongo:7"
}

variable "database" {
  description = "Database name that clients should use."
  type        = string
  default     = "testdb"
}

variable "labels" {
  type    = map(string)
  default = {}
}
