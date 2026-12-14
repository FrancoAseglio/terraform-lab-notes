output "vpc_id" {
  value = aws_vpc.main.id
}

output "public_subnet_ids" {
  value = { for az, s in aws_subnet.public : az => s.id }
}

output "private_subnet_cidrs" {
  value = local.private_subnets
}

output "ami_id" {
  value = data.aws_ami.al2023.id
}
