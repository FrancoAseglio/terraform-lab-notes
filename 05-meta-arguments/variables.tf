variable "servers" {
  description = "Server names. Steps 1 and 2 remove one to compare count and for_each."
  type        = list(string)
  default     = ["alpha", "bravo", "charlie"]
}

variable "sites" {
  description = "One entry per site: the key is the name, the value its settings."
  type = map(object({
    port = number
    tls  = optional(bool, false)
  }))
  default = {
    shop = { port = 8080, tls = true }
    blog = { port = 8081 }
  }
}

variable "release" {
  description = "Release version. Steps 4 and 5 change it."
  type        = string
  default     = "1.0.0"
}
