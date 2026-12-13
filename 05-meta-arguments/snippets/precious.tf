# Step 6: a resource Terraform refuses to destroy.
# Copy it next to main.tf: cp snippets/precious.tf .

resource "local_file" "precious" {
  filename = "${path.module}/out/precious.txt"
  content  = "do not delete me\n"

  lifecycle {
    prevent_destroy = true
  }
}
