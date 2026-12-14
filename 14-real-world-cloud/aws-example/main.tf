# A small network and a locked-down security group: the kind of code that
# Sessions 1-13 prepared you to read. Compare each part with the session
# where you met the idea.

locals {
  name = "${var.project}-${var.environment}" # Session 2: locals

  # Session 6: cidrsubnet, for expressions. One public and one private subnet per AZ.
  public_subnets  = { for i, az in var.azs : az => cidrsubnet(var.vpc_cidr, 8, i) }
  private_subnets = { for i, az in var.azs : az => cidrsubnet(var.vpc_cidr, 8, i + 100) }
}

resource "aws_vpc" "main" {
  cidr_block           = var.vpc_cidr
  enable_dns_hostnames = true

  tags = { Name = local.name }
}

# Session 5: for_each over a map, so each subnet is addressed by its AZ.
resource "aws_subnet" "public" {
  for_each = local.public_subnets

  vpc_id            = aws_vpc.main.id
  availability_zone = each.key
  cidr_block        = each.value

  tags = { Name = "${local.name}-public-${each.key}" }
}

resource "aws_subnet" "private" {
  for_each = local.private_subnets

  vpc_id            = aws_vpc.main.id
  availability_zone = each.key
  cidr_block        = each.value

  tags = { Name = "${local.name}-private-${each.key}" }
}

resource "aws_security_group" "app" {
  name        = "${local.name}-app"
  description = "App servers"
  vpc_id      = aws_vpc.main.id

  # Session 5: replacing a security group in use fails unless the new one exists first.
  lifecycle {
    create_before_destroy = true
  }
}

resource "aws_vpc_security_group_ingress_rule" "admin" {
  security_group_id = aws_security_group.app.id
  description       = "Admin port, internal range only"
  cidr_ipv4         = var.admin_cidr
  from_port         = 8081
  to_port           = 8081
  ip_protocol       = "tcp"
}

# Session 7: a data source reads something that exists. Here: the latest
# Amazon Linux image, looked up at plan time instead of hard-coding an ID.
data "aws_ami" "al2023" {
  most_recent = true
  owners      = ["amazon"]

  filter {
    name   = "name"
    values = ["al2023-ami-2023.*-arm64"]
  }
}
