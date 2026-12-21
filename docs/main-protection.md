# Protect main

Merging this file does not change GitHub settings. A repository administrator enables the rules once.

1. Confirm that the **Code quality** workflow has produced a successful **check** job on a recent pull request.
2. Download [main.json](../.github/rulesets/main.json) as raw JSON. Open [repository rulesets](https://github.com/AKharitonashvili/Trading-Demo/settings/rules) and choose **New ruleset** and **Import a ruleset**.
3. Review the imported settings. Target only `main`, select GitHub Actions as the source of `check`, leave the bypass list empty and set enforcement to **Active**. Save.
4. Open a pull request and check the merge box. A pending or failing `check` must block merging. Update stale branches and wait for the new run before merging.

The rule requires a pull request, an up-to-date branch and resolved conversations. It blocks force pushes and deletion. It allows a solo maintainer to review and merge their own work without a second person. If another reviewer is available, change the required approval count to one. The ruleset does not enable automatic merging.

If the job is renamed, update the required check in GitHub before retiring the old name. Editing the JSON file alone does not update the live rule.
