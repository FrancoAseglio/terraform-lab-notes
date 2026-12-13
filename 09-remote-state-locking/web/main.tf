# The "web" configuration: a web server on the network owned by ../network.
# It has its own state, and READS the network's state without being able to change it.

terraform {
  required_version = ">= 1.10"

  required_providers {
    docker = {
      source  = "kreuzwerker/docker"
      version = "~> 4.7"
    }
  }

  backend "s3" {
    key = "web/terraform.tfstate"
  }
}

provider "docker" {}

# Read the outputs of another configuration's state.
# The backend settings are repeated here: a data source cannot read s3.hcl.
data "terraform_remote_state" "network" {
  backend = "s3"

  config = {
    bucket                      = "tfstate"
    key                         = "network/terraform.tfstate"
    region                      = "us-east-1"
    endpoints                   = { s3 = "http://localhost:8333" }
    use_path_style              = true
    skip_credentials_validation = true
    skip_requesting_account_id  = true
    skip_metadata_api_check     = true
    skip_region_validation      = true
  }
}

resource "docker_image" "nginx" {
  name         = "nginx:1.27-alpine"
  keep_locally = true
}

resource "docker_container" "web" {
  name  = "tflab-web"
  image = docker_image.nginx.image_id

  networks_advanced {
    name = data.terraform_remote_state.network.outputs.network_name
  }

  ports {
    internal = 80
    external = 8092
  }
}

output "network_used" {
  value = data.terraform_remote_state.network.outputs.network_name
}
