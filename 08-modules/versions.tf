terraform {
  required_version = ">= 1.10"

  required_providers {
    docker = {
      source  = "kreuzwerker/docker"
      version = "~> 4.7"
    }
  }
}

# No arguments: use DOCKER_HOST if set, otherwise the default local socket.
# Against a remote Docker host you would set `host = "ssh://user@server"` here.
provider "docker" {}
