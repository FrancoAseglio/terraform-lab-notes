window.Quiz.questionData.push({
  "id": "fundamentals",
  "title": "Terraform fundamentals",
  "short": "Fundamentals",
  "description": "Declarative infrastructure, providers, the dependency graph and the core files.",
  "questions": [
    {
      "type": "tf",
      "difficulty": "Easy",
      "category": "Infrastructure as code",
      "assessmentArea": "fundamentals",
      "prompt": "Terraform is declarative: you describe the end state you want, and Terraform works out which create, update and delete calls get there.",
      "correct": true,
      "explanation": "You write what should exist. Terraform compares it with the state and with reality, and plans the API calls needed to close the gap."
    },
    {
      "type": "mcq",
      "difficulty": "Easy",
      "category": "Providers",
      "assessmentArea": "fundamentals",
      "prompt": "Which part of Terraform knows how to talk to a specific API, such as Docker, Kubernetes or AWS?",
      "options": [
        "A module",
        "A backend",
        "A provider",
        "A workspace"
      ],
      "correct": 2,
      "explanation": "Providers are plugins that translate resources into API calls. Terraform core builds the graph and the plan; providers do the actual work."
    },
    {
      "type": "match",
      "difficulty": "Easy",
      "category": "CLI workflow",
      "assessmentArea": "fundamentals",
      "prompt": "Match each command with what it does:",
      "pairs": [
        {
          "left": "`terraform init`",
          "right": "Downloads providers and modules, and configures the backend"
        },
        {
          "left": "`terraform plan`",
          "right": "Shows what would change, without changing anything"
        },
        {
          "left": "`terraform apply`",
          "right": "Makes the changes and records the result in state"
        },
        {
          "left": "`terraform destroy`",
          "right": "Deletes everything this configuration manages"
        }
      ],
      "explanation": "These four commands are the whole basic loop. `plan` is read-only; `apply` and `destroy` show a plan and ask before acting."
    },
    {
      "type": "mcq",
      "difficulty": "Intermediate",
      "category": "Dependency graph",
      "assessmentArea": "fundamentals",
      "prompt": "Nothing in a configuration says \"create the network first\". How does Terraform still create the network before the container that uses it?",
      "options": [
        "It retries the container until the network exists",
        "It creates resources in the order they appear in the file",
        "The container references the network's attributes, which creates a dependency in the graph",
        "It creates resources in alphabetical order of their type"
      ],
      "correct": 2,
      "explanation": "A reference like `docker_network.lab.name` is an implicit dependency. Terraform builds a graph from these references and runs independent resources in parallel."
    },
    {
      "type": "tf",
      "difficulty": "Intermediate",
      "category": "Configuration files",
      "assessmentArea": "repo-recall",
      "source": "04-state-surgery/README.md",
      "prompt": "Terraform reads every `.tf` file in the current directory and in its subfolders, which is why the labs keep spare files in `snippets/`.",
      "correct": false,
      "explanation": "Terraform only reads the `.tf` files directly in the working directory. Subfolders are ignored (unless called as modules), so files in `snippets/` stay inactive until you copy them in."
    },
    {
      "type": "tf",
      "difficulty": "Easy",
      "category": "Configuration files",
      "assessmentArea": "fundamentals",
      "source": "01-cli-workflow/README.md",
      "prompt": "`.terraform.lock.hcl` should be committed to git, while the `.terraform/` folder should not.",
      "correct": true,
      "explanation": "The lock file pins exact provider versions and checksums so everyone gets the same build. `.terraform/` holds the downloaded binaries, recreated by `terraform init`."
    },
    {
      "type": "command",
      "difficulty": "Easy",
      "category": "CLI workflow",
      "assessmentArea": "fundamentals",
      "prompt": "Write the command that rewrites every `.tf` file in the current directory and all subdirectories into the canonical style.",
      "placeholder": "terraform ...",
      "acceptedAnswers": [
        "terraform fmt -recursive",
        "terraform fmt --recursive"
      ],
      "canonicalAnswer": "terraform fmt -recursive",
      "explanation": "`terraform fmt` formats the current directory; `-recursive` includes subfolders such as modules. In CI, add `-check` to fail instead of rewriting."
    },
    {
      "type": "mcq",
      "difficulty": "Intermediate",
      "category": "State",
      "assessmentArea": "fundamentals",
      "prompt": "Why does Terraform need a state file at all?",
      "options": [
        "To keep a copy of the configuration in case the `.tf` files are lost",
        "To cache provider binaries between runs",
        "To store the plan until it is applied",
        "To map each resource in the code to the real object it created, with its IDs and attributes"
      ],
      "correct": 3,
      "explanation": "State is Terraform's memory: which real object belongs to which resource address. Without it, Terraform could not tell \"update this container\" from \"create a new one\"."
    }
  ]
});
