name: Issue Tempalte
title: "[Issue]: "
assignees:
  - imdevan
body:
  - type: input
    id: stylus_project
    attributes:
      label: What project is this issue affecting
      placeholder: ex. Minimal Facebook
    validations:
      required: true
