window.Quiz.questionData.push({
  "id": "kubernetes-helm",
  "title": "Kubernetes and Helm",
  "short": "Kubernetes & Helm",
  "description": "Lab 11: the Kubernetes and Helm providers on kind, provisioners and shared ownership.",
  "questions": [
    {
      "type": "command",
      "difficulty": "Easy",
      "category": "Cluster",
      "assessmentArea": "repo-recall",
      "source": "11-kubernetes-helm/README.md",
      "prompt": "Write the command that creates the Lab 11 kind cluster named `tflab` from `cluster.yml`.",
      "placeholder": "kind create cluster ...",
      "acceptedAnswers": [
        "kind create cluster --name tflab --config cluster.yml",
        "kind create cluster --config cluster.yml --name tflab",
        "kind create cluster --name=tflab --config=cluster.yml"
      ],
      "canonicalAnswer": "kind create cluster --name tflab --config cluster.yml",
      "explanation": "The cluster is created outside the Terraform configuration that deploys onto it."
    },
    {
      "type": "mcq",
      "difficulty": "Intermediate",
      "category": "Cluster",
      "assessmentArea": "fundamentals",
      "source": "11-kubernetes-helm/README.md",
      "prompt": "Why do the cluster and the workloads on it belong in separate configurations?",
      "options": [
        "The Kubernetes provider must connect to the cluster during plan, which fails if the cluster is created in the same run",
        "Helm charts can only be installed by hand",
        "kind clusters are not supported by Terraform",
        "Terraform cannot create Kubernetes clusters"
      ],
      "correct": 0,
      "explanation": "Provider configuration that depends on a resource created in the same apply is fragile. Splitting them also gives the cluster and the apps separate lifecycles."
    },
    {
      "type": "mcq",
      "difficulty": "Intermediate",
      "category": "Provider config",
      "assessmentArea": "repo-recall",
      "source": "11-kubernetes-helm/README.md",
      "prompt": "How does Lab 11 make sure Terraform talks to the right cluster?",
      "options": [
        "It asks for the cluster name on every apply",
        "It uses whatever context kubectl currently has selected",
        "It sets `config_context = var.kube_context` in the provider configuration",
        "It reads the cluster IP from an output"
      ],
      "correct": 2,
      "explanation": "`kind create` silently switches kubectl's current context. Pinning the context in the provider means a context switch cannot redirect an apply."
    },
    {
      "type": "tf",
      "difficulty": "Easy",
      "category": "Helm",
      "assessmentArea": "fundamentals",
      "source": "11-kubernetes-helm/README.md",
      "prompt": "`helm_release` lets Terraform pass chart values (for example a replica count from a Terraform variable), and a value change shows in the plan as an update to the release.",
      "correct": true,
      "explanation": "The lab upgrades the Traefik release by changing a variable, and Helm performs the upgrade."
    },
    {
      "type": "mcq",
      "difficulty": "Advanced",
      "category": "Provisioners",
      "assessmentArea": "fundamentals",
      "source": "11-kubernetes-helm/README.md",
      "prompt": "The lab uses a `local-exec` provisioner to run `kind load`. What is a limit of provisioners?",
      "options": [
        "They cannot use variables",
        "They can only run on Linux",
        "They run on every plan",
        "Terraform cannot see or plan what the command changes, and does not undo it on destroy"
      ],
      "correct": 3,
      "explanation": "A provisioner is a side effect outside the plan and the state. Use one only when no provider can do the job, as here, where loading an image into kind has no resource."
    },
    {
      "type": "mcq",
      "difficulty": "Intermediate",
      "category": "Drift",
      "assessmentArea": "fundamentals",
      "source": "11-kubernetes-helm/README.md",
      "prompt": "Someone runs `kubectl scale deployment items --replicas=5`, and Terraform's code says 2. What does the next `terraform apply` do?",
      "options": [
        "It fails with a conflict",
        "It plans an in-place update back to 2",
        "Nothing: Terraform does not track replicas",
        "It accepts 5 and updates the code"
      ],
      "correct": 1,
      "explanation": "Terraform owns that field and reverts drift. If an autoscaler should own it, tell Terraform with `ignore_changes`, or leave the field out."
    },
    {
      "type": "tf",
      "difficulty": "Intermediate",
      "category": "Helm",
      "assessmentArea": "repo-recall",
      "source": "11-kubernetes-helm/README.md",
      "prompt": "After `terraform destroy` in Lab 11, the `traefik` namespace is still there, because Helm's `create_namespace` creates it but never deletes it.",
      "correct": true,
      "explanation": "Only what Terraform manages as a resource is destroyed. Manage the namespace as a `kubernetes_namespace_v1` resource if it should go too."
    }
  ]
});
