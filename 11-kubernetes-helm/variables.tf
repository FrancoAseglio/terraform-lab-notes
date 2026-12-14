variable "kube_context" {
  description = "kubeconfig context to deploy to. kind names it kind-<cluster name>."
  type        = string
  default     = "kind-tflab"
}

variable "kind_cluster" {
  description = "kind cluster name, used to load the app image into the nodes."
  type        = string
  default     = "tflab"
}

variable "namespace" {
  type    = string
  default = "tflab"
}

variable "app_replicas" {
  type    = number
  default = 2
}

variable "traefik_chart_version" {
  description = "Pinned chart version, like a module or provider version."
  type        = string
  default     = "42.4.3"
}

variable "traefik_replicas" {
  description = "Traefik Pods. Step 5 changes it to upgrade the Helm release."
  type        = number
  default     = 1
}
