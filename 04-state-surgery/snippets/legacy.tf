# Step 3: a hand-written, minimal definition of the imported container.
# Copy it next to main.tf: cp snippets/legacy.tf .

resource "docker_container" "legacy" {
  name  = "legacy-web"
  image = "nginx:1.27-alpine"

  ports {
    internal = 80
    external = 8090
  }

  # The Docker provider does not read env and ports back from an existing
  # container. Without this, the import plan wants to REPLACE the container.
  lifecycle {
    ignore_changes = [env, ports]
  }
}
