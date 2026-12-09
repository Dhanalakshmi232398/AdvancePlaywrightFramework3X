# Run Playwright shards on four Jenkins agents

**Status:** Jenkins execution plan; not yet run on the connected agents  
**Controller:** Existing Jenkins controller (parent machine)  
**Workers:** Four existing Jenkins agents (slaves) with separate machines/IPs  
**Suite:** `src/tests/e2e-shard/` (currently 12 login specs)  
**Shard size:** 3 tests per agent, using Playwright `--shard=N/4`

## Goal and approach

Jenkins already manages the controller-to-agent connections. The pipeline should use Jenkins agent labels to schedule one Playwright shard on each worker in parallel; it should not SSH to agent IP addresses or start Docker containers.

Each agent checks out the same Jenkins build revision, runs one shard, and saves its own JSON, Playwright blob, and custom TTA report/media files. Jenkins `stash`/`unstash` transfers these files to a merge stage running on an agent. The merge stage creates the standard Playwright HTML report and the custom TTA customer report, then archives both in Jenkins.

The controller should orchestrate builds, not execute browser tests. Use an agent for the merge stage as well.

## Jenkins and agent prerequisites

1. Assign a unique Jenkins label to each worker, for example:

   | Machine | Example Jenkins label |
   | --- | --- |
   | Worker 1 | `pw-worker-1` |
   | Worker 2 | `pw-worker-2` |
   | Worker 3 | `pw-worker-3` |
   | Worker 4 | `pw-worker-4` |

   These labels are examples; substitute the actual labels configured in Jenkins. The four labels must target four distinct machines. Do not assign one shared label if Jenkins could schedule two shards on the same host.

2. Ensure each agent is online and has an executor available. For one shard per machine, one executor per worker is sufficient.
3. Ensure workers have Git, Node.js/npm versions compatible with the project, and the Linux system libraries needed by Chromium.
4. Install project dependencies and Chromium in each worker workspace during the pipeline. For stable/fast builds, pre-provision or cache browser binaries and OS dependencies on the workers.
5. Ensure each worker can reach the source repository and `https://app.thetestingacademy.com`. Jenkins manages agent connections; worker IPs are not needed in the Jenkinsfile.
6. Store any required credentials in Jenkins Credentials and bind them only to the relevant stages. The current demo login tests use repository test data and need only the configured base URL.
7. Ensure the repository commit used by the build includes:
   - The 12 specs under `src/tests/e2e-shard/`.
   - `src/utils/CustomerReporter.ts` supporting `TTA_REPORT_DIR` for report and media output.
   - `scripts/merge-custom-report.ts` for merging the shard JSON and custom media.
   - `tsx` as a project dependency.

## Pipeline outline

Create a Jenkins Pipeline job pointing at the repository's `Jenkinsfile`, or paste the example below into the job's Pipeline definition. Replace the example agent labels with the labels already assigned to the four connected machines.

The example assumes Linux agents (the shell steps use `sh`). It checks out the same SCM revision on each agent, limits each shard to one worker, stashes its artifacts, and merges them on the designated merge agent.

```groovy
pipeline {
    agent none

    options {
        timestamps()
        disableConcurrentBuilds()
    }

    environment {
        BASE_URL = 'https://app.thetestingacademy.com'
        RUN_ID = "jenkins-${BUILD_NUMBER}"
    }

    stages {
        stage('Run four Playwright shards') {
            steps {
                script {
                    def branches = [:]
                    (1..4).each { shardValue ->
                        def shard = shardValue
                        branches["Shard ${shard}"] = {
                            node("pw-worker-${shard}") {
                                deleteDir()
                                checkout scm
                                withEnv(["SHARD_NUMBER=${shard}"]) {
                                    sh '''
                                        set -eu
                                        node --version
                                        npm --version
                                        npm ci
                                        npx playwright install chromium

                                        shard_root="$WORKSPACE/reports/e2e-jenkins-$BUILD_NUMBER/shard-$SHARD_NUMBER"
                                        mkdir -p "$shard_root/json" "$shard_root/blob" "$shard_root/custom"

                                        export CI=1
                                        export PLAYWRIGHT_JSON_OUTPUT_NAME="$shard_root/json/report-$SHARD_NUMBER.json"
                                        export PLAYWRIGHT_BLOB_OUTPUT_DIR="$shard_root/blob"
                                        export TTA_REPORT_DIR="$shard_root/custom"

                                        npx playwright test src/tests/e2e-shard \
                                            --project=chromium \
                                            --workers=1 \
                                            --retries=0 \
                                            --timeout=120000 \
                                            --shard="$SHARD_NUMBER/4" \
                                            --reporter=blob,json,./src/utils/CustomerReporter.ts
                                    '''
                                }
                                stash(
                                    name: "playwright-shard-${shard}",
                                    includes: "reports/e2e-jenkins-${env.BUILD_NUMBER}/shard-${shard}/**",
                                    allowEmpty: false
                                )
                            }
                        }
                    }
                    parallel branches
                }
            }
        }

        stage('Merge and archive reports') {
            agent { label 'pw-worker-1' }
            steps {
                deleteDir()
                checkout scm
                script {
                    (1..4).each { shard ->
                        unstash "playwright-shard-${shard}"
                    }
                }
                sh '''
                    set -eu
                    report_root="$WORKSPACE/reports/e2e-jenkins-$BUILD_NUMBER"
                    mkdir -p "$report_root/json" "$report_root/blobs" "$report_root/html" "$report_root/custom"

                    for shard in 1 2 3 4; do
                        shard_root="$report_root/shard-$shard"
                        test -s "$shard_root/json/report-$shard.json"
                        set -- "$shard_root"/blob/*.zip
                        test -f "$1"
                        cp "$shard_root/json/report-$shard.json" "$report_root/json/report-$shard.json"
                        cp "$1" "$report_root/blobs/report-$shard.zip"
                    done

                    export PLAYWRIGHT_HTML_OUTPUT_DIR="$report_root/html"
                    npx playwright merge-reports --reporter=html "$report_root/blobs"

                    npx tsx ./scripts/merge-custom-report.ts \
                        --json-dir "$report_root/json" \
                        --output-dir "$report_root/custom" \
                        --run-id "$BUILD_NUMBER"
                '''
                archiveArtifacts(
                    artifacts: "reports/e2e-jenkins-${env.BUILD_NUMBER}/**",
                    fingerprint: true,
                    allowEmptyArchive: false
                )
            }
        }
    }
}
```

### Configure the example for your Jenkins

- Replace `pw-worker-1` through `pw-worker-4` with the actual labels for the four machines. Keep each label mapped to its intended, distinct agent.
- The merge stage uses worker 1 after its shard stage completes. If preferred, assign a separate report-merge label and use a dedicated agent.
- The example calls `npx playwright install chromium`; provision Chromium's required OS libraries on the agents ahead of time. If agents permit installing system dependencies during a job, use `npx playwright install --with-deps chromium` instead.
- `checkout scm` ensures the stages use the revision associated with this Jenkins build. Confirm all agents print the same `git rev-parse HEAD` when troubleshooting checkout differences.
- Jenkins' `BUILD_NUMBER` namespaces the build output; `disableConcurrentBuilds()` prevents collisions for this job.
- `stash`/`unstash` is convenient for these artifacts, but video and trace files can be large. For larger suites, configure a Jenkins Artifact Manager backed by external storage or use the organization's artifact repository instead of routing large stashes through the controller.

## Run and inspect the build

1. Confirm all four agents show online in Jenkins and have the expected labels.
2. Start the Pipeline job for the desired branch/commit.
3. In the console log, verify each parallel stage ran on a different worker and reports `Running 3 tests ... shard N of 4`.
4. Confirm all four shard stages succeeded and the merge stage completes.
5. Check the build's archived artifacts. The expected report paths are:

   ```text
   reports/e2e-jenkins-<build-number>/
     html/index.html
     custom/index.html
     custom/report_<run-id>.html
     custom/screenshots/
     custom/videos/
     custom/traces/
     json/report-1.json ... report-4.json
     blobs/report-1.zip ... report-4.zip
     shard-1/ ... shard-4/
   ```

6. Download `custom/index.html` and its sibling media directories together to view the custom report; links in the report are relative to the custom report directory. Download `html/` to view the standard merged Playwright report.
7. For the current 12-test suite with `screenshot`, `video`, and `trace` set to `on`, expect 12 screenshots, 12 videos, 12 traces, 12 passed tests, and zero failed/skipped tests.

If the Jenkins HTML Publisher plugin is installed and approved, the merge stage can additionally publish `reports/e2e-jenkins-${BUILD_NUMBER}/custom/index.html` and `.../html/index.html` as build actions. Archiving artifacts is the baseline and does not require that plugin.

## Failure handling and operations

- A failed shard must fail the Jenkins build. Do not present a partial merge as a successful 12-test run.
- The basic Jenkinsfile above archives output after successful shard completion. To retain diagnostics for failed or interrupted shards, wrap shard execution in `try/finally` and stash any files that exist, or use a Jenkins `post { always { ... } }` strategy. Keep the final build result failed when any shard exits nonzero.
- If setup fails before the test reporter starts, the shard may not produce JSON or custom report files; record that stage's console log and do not claim a complete merge.
- Confirm each shard's JSON and blob are present before merging. The merge helper expects `json/report-N.json` to correspond to `shard-N/custom/` for the screenshots, videos, and traces.
- The workers exercise the same remote demo site concurrently. Watch for rate limiting or shared test-account contention. Reduce the number of concurrent shards or serialize execution if failures indicate contention.
- Set retention for Jenkins artifacts and test logs according to organizational policy. Avoid archiving secrets or unnecessary personal data.
- This document describes the Jenkins job configuration only. It does not create or modify a `Jenkinsfile`, connect to agents, or start a Jenkins build.
