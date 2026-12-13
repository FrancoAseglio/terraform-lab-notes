# Lab 04: change the state on purpose (import, moved, removed, replace).
#
# One container managed from the start. Step 1 adds a second one that was
# created by hand, outside Terraform.

resource "docker_image" "nginx" {
  name         = "nginx:1.27-alpine"
  keep_locally = true # destroy removes the container, not the image
}

resource "docker_container" "app" {
  name  = "surgery-app"
  image = docker_image.nginx.image_id

  ports {
    internal = 80
    external = 8091
  }
}

output "app_url" {
  value = "http://localhost:8091"
}
