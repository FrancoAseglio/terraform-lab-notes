output "name" {
  description = "Container name, which is also its DNS name on the network."
  value       = docker_container.this.name
}

output "url" {
  description = "URL on the host, or null if the port is not published."
  value       = var.external_port == null ? null : "http://localhost:${var.external_port}"
}

output "image_id" {
  value = docker_image.this.image_id
}
