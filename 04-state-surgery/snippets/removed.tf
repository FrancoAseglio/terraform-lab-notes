# Step 6: stop managing the legacy container WITHOUT destroying it.
# Copy it next to main.tf: cp snippets/removed.tf .

removed {
  from = docker_container.legacy

  lifecycle {
    destroy = false
  }
}
