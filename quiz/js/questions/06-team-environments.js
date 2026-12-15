window.Quiz.questionData.push({
  "id": "team-environments",
  "title": "Remote state and environments",
  "short": "Remote state & envs",
  "description": "Labs 9-10: an S3 backend with locking, migrating state, remote state data, workspaces vs directories.",
  "questions": [
    {
      "type": "mcq",
      "difficulty": "Easy",
      "category": "Remote state",
      "assessmentArea": "fundamentals",
      "source": "09-remote-state-locking/README.md",
      "prompt": "Why does local state not work for a team?",
      "options": [
        "Each person has their own copy, nobody can lock it, and it lives on one laptop",
        "Terraform refuses to apply with local state when more than one user exists",
        "Local state cannot store sensitive values",
        "It is slower than remote state"
      ],
      "correct": 0,
      "explanation": "Two copies of the truth drift apart, and two people can apply at once. A shared backend with locking solves both."
    },
    {
      "type": "mcq",
      "difficulty": "Intermediate",
      "category": "Remote state",
      "assessmentArea": "repo-recall",
      "source": "09-remote-state-locking/README.md",
      "prompt": "Lab 9 needs an S3 API without a cloud account. What provides it?",
      "options": [
        "LocalStack",
        "MinIO",
        "SeaweedFS, running in a container",
        "A folder mounted as a bucket by Terraform"
      ],
      "correct": 2,
      "explanation": "The lab runs SeaweedFS's S3 gateway in Docker. Terraform's `s3` backend talks to it exactly as it would to AWS."
    },
    {
      "type": "tf",
      "difficulty": "Intermediate",
      "category": "Remote state",
      "assessmentArea": "fundamentals",
      "source": "09-remote-state-locking/README.md",
      "prompt": "The configuration that uses the S3 backend should also create the bucket that stores its own state.",
      "correct": false,
      "explanation": "It is a chicken-and-egg problem: the backend must exist before `init`. The bucket is created separately (by hand, a script, or a small bootstrap configuration)."
    },
    {
      "type": "command",
      "difficulty": "Advanced",
      "category": "Migration",
      "assessmentArea": "repo-recall",
      "source": "09-remote-state-locking/README.md",
      "prompt": "You added `backend \"s3\" { key = ... }` to a configuration that has local state. The rest of the settings are in `../s3.hcl`. Write the command that copies the existing state to the bucket.",
      "placeholder": "terraform init ...",
      "acceptedAnswers": [
        "terraform init -migrate-state -backend-config=../s3.hcl",
        "terraform init -backend-config=../s3.hcl -migrate-state",
        "terraform init -migrate-state -backend-config ../s3.hcl"
      ],
      "canonicalAnswer": "terraform init -migrate-state -backend-config=../s3.hcl",
      "explanation": "A partial backend config keeps endpoints and credentials out of the code. `-migrate-state` asks, then copies the state across without recreating anything."
    },
    {
      "type": "tf",
      "difficulty": "Intermediate",
      "category": "Locking",
      "assessmentArea": "fundamentals",
      "source": "09-remote-state-locking/README.md",
      "prompt": "With `use_lockfile = true`, the S3 backend locks by writing a `.tflock` object next to the state, so no DynamoDB table is needed.",
      "correct": true,
      "explanation": "S3-native locking replaced the DynamoDB lock table, which is now deprecated for this purpose."
    },
    {
      "type": "mcq",
      "difficulty": "Intermediate",
      "category": "Remote state",
      "assessmentArea": "fundamentals",
      "source": "09-remote-state-locking/README.md",
      "prompt": "What can one configuration read from another through `data \"terraform_remote_state\"`?",
      "options": [
        "Any resource attribute in its state",
        "Its variables and their values",
        "Its plan files",
        "Its root module outputs"
      ],
      "correct": 3,
      "explanation": "Only outputs are exposed, which keeps an explicit interface between configurations. The reader also needs access to that state."
    },
    {
      "type": "command",
      "difficulty": "Easy",
      "category": "Workspaces",
      "assessmentArea": "fundamentals",
      "source": "10-environments/README.md",
      "prompt": "Write the command that creates a workspace named `dev` and switches to it.",
      "placeholder": "terraform workspace ...",
      "acceptedAnswers": [
        "terraform workspace new dev"
      ],
      "canonicalAnswer": "terraform workspace new dev",
      "explanation": "`workspace new` creates and selects. `terraform workspace show` tells you where you are: check it before every apply."
    },
    {
      "type": "mcq",
      "difficulty": "Intermediate",
      "category": "Workspaces",
      "assessmentArea": "fundamentals",
      "source": "10-environments/README.md",
      "prompt": "What is \"the workspace trap\" from Lab 10?",
      "options": [
        "Deleting a workspace destroys its resources",
        "Workspaces cannot have different variable values",
        "Workspaces share one state file, so they overwrite each other",
        "Nothing in the directory shows which workspace is selected, so it is easy to apply to the wrong environment"
      ],
      "correct": 3,
      "explanation": "Same code, same folder, different state: the selected workspace is hidden state on your machine. The lab guards against running in `default`."
    },
    {
      "type": "tf",
      "difficulty": "Intermediate",
      "category": "Environments",
      "assessmentArea": "fundamentals",
      "source": "10-environments/README.md",
      "prompt": "For long-lived environments like dev and prod, one directory per environment calling a shared module is usually safer than workspaces.",
      "correct": true,
      "explanation": "Directories make the environment visible (`pwd`), allow different backends and permissions per environment, and let changes reach prod through a deliberate edit."
    }
  ]
});
