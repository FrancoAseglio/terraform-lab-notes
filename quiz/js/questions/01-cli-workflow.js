window.Quiz.questionData.push({
  "id": "cli-workflow",
  "title": "The CLI workflow",
  "short": "CLI workflow",
  "description": "Lab 1: init, plan, apply, destroy, the lock file, the state file and drift.",
  "questions": [
    {
      "type": "mcq",
      "difficulty": "Easy",
      "category": "init",
      "assessmentArea": "fundamentals",
      "source": "01-cli-workflow/README.md",
      "prompt": "Where does `terraform init` put the provider plugins it downloads?",
      "options": [
        "`~/.terraform.d/state/`",
        "`.terraform/` in the working directory",
        "`terraform.tfstate`",
        "`.terraform.lock.hcl`"
      ],
      "correct": 1,
      "explanation": "Providers go into `.terraform/providers/` in the working directory. The lock file only records their versions and checksums."
    },
    {
      "type": "match",
      "difficulty": "Easy",
      "category": "Reading a plan",
      "assessmentArea": "fundamentals",
      "source": "01-cli-workflow/README.md",
      "prompt": "Match each plan symbol with its meaning:",
      "pairs": [
        {
          "left": "`+`",
          "right": "create"
        },
        {
          "left": "`-`",
          "right": "destroy"
        },
        {
          "left": "`~`",
          "right": "update in place"
        },
        {
          "left": "`-/+`",
          "right": "destroy, then create a replacement"
        }
      ],
      "explanation": "Reading these four symbols, and counting them in the summary line, is the habit every lab builds before `apply`."
    },
    {
      "type": "mcq",
      "difficulty": "Intermediate",
      "category": "Reading a plan",
      "assessmentArea": "fundamentals",
      "source": "01-cli-workflow/README.md",
      "prompt": "A plan shows `# forces replacement` next to one attribute. What does it mean?",
      "options": [
        "The resource is tainted and must be imported again",
        "The provider cannot change that attribute on an existing object, so it must be destroyed and recreated",
        "The attribute will be changed in place, but the change is forced without asking",
        "Terraform will ignore the attribute from now on"
      ],
      "correct": 1,
      "explanation": "Some attributes are immutable. Changing one turns an update into `-/+`, and anything that references the replaced object may be replaced too."
    },
    {
      "type": "tf",
      "difficulty": "Easy",
      "category": "State",
      "assessmentArea": "fundamentals",
      "source": "01-cli-workflow/README.md",
      "prompt": "Right after a successful `apply`, a second `terraform plan` shows `No changes`, because the code, the state and the real objects all agree.",
      "correct": true,
      "explanation": "`plan` compares the configuration with the state refreshed from reality. After a clean apply there is nothing left to do."
    },
    {
      "type": "mcq",
      "difficulty": "Intermediate",
      "category": "Drift",
      "assessmentArea": "fundamentals",
      "source": "01-cli-workflow/README.md",
      "prompt": "You delete a file that Terraform created, outside Terraform. What happens on the next `terraform plan`?",
      "options": [
        "The refresh notices the object is gone, and the plan creates it again",
        "Terraform removes the resource from the code",
        "Nothing: Terraform only looks at the state file",
        "Terraform fails because the state is corrupted"
      ],
      "correct": 0,
      "explanation": "This is drift. `plan` refreshes each resource from the real world first, sees it is missing, and proposes to create it so reality matches the code again."
    },
    {
      "type": "tf",
      "difficulty": "Easy",
      "category": "State",
      "assessmentArea": "fundamentals",
      "source": "01-cli-workflow/README.md",
      "prompt": "The `terraform.tfstate` file is safe to commit, because it only contains resource IDs.",
      "correct": false,
      "explanation": "State holds every attribute Terraform reads back, including passwords and keys, in plain text. It is gitignored in every lab, and teams keep it in a remote backend."
    },
    {
      "type": "command",
      "difficulty": "Intermediate",
      "category": "plan",
      "assessmentArea": "fundamentals",
      "source": "01-cli-workflow/README.md",
      "prompt": "Write the command that creates a plan and saves it to a file named `tfplan`, so that exactly that plan can be applied later.",
      "placeholder": "terraform ...",
      "acceptedAnswers": [
        "terraform plan -out=tfplan",
        "terraform plan -out tfplan"
      ],
      "canonicalAnswer": "terraform plan -out=tfplan",
      "explanation": "`terraform apply tfplan` then applies exactly what was reviewed, with no new questions. Plan files may contain secrets: never commit them."
    }
  ]
});
