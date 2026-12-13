# Step 4: tell Terraform that docker_container.app is now called
# docker_container.frontend. Copy it next to main.tf: cp snippets/moved.tf .

moved {
  from = docker_container.app
  to   = docker_container.frontend
}
