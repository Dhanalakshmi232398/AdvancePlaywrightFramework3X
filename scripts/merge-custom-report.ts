import * as fs from 'fs';
import * as path from 'path';
import CustomerTTAReporter, {
    type StepData,
    type SuiteStats,
    type TestData,
} from '../src/utils/CustomerReporter';

function readArgument(name: string): string {
    const index = process.argv.indexOf(name);
    if (index < 0 || !process.argv[index + 1]) {
        throw new Error(`Missing required argument: ${name}`);
    }
    return process.argv[index + 1];
}

const jsonDirectory = path.resolve(readArgument('--json-dir'));
const outputDirectory = path.resolve(readArgument('--output-dir'));
const runId = readArgument('--run-id');

process.env.TTA_REPORT_DIR = outputDirectory;

const statusMap: Record<string, TestData['status']> = {
    passed: 'passed',
    failed: 'failed',
    skipped: 'skipped',
    timedOut: 'timedOut',
};

const stats: SuiteStats = { total: 0, passed: 0, failed: 0, skipped: 0, flaky: 0 };
const tests: TestData[] = [];

function absoluteFile(file: string): string {
    if (!file) return '';
    return path.isAbsolute(file) ? file : path.resolve('/work', file);
}

function copyMediaForShardTest(
    mediaDirectory: string,
    shardTestIndex: number,
    mergedTestIndex: number,
): { screenshots: TestData['screenshots']; video?: string; trace?: string } {
    const screenshots: TestData['screenshots'] = [];
    const screenshotDirectory = path.join(mediaDirectory, 'screenshots');
    if (fs.existsSync(screenshotDirectory)) {
        for (const file of fs.readdirSync(screenshotDirectory)
            .filter((name) => name.startsWith(`screenshot_${shardTestIndex}_`) && name.endsWith('.png'))
            .sort()) {
            const destinationName = `screenshot_${mergedTestIndex}_${screenshots.length + 1}.png`;
            const destinationDirectory = path.join(outputDirectory, 'screenshots');
            fs.mkdirSync(destinationDirectory, { recursive: true });
            fs.copyFileSync(
                path.join(screenshotDirectory, file),
                path.join(destinationDirectory, destinationName),
            );
            screenshots.push({ name: 'screenshot', path: `screenshots/${destinationName}` });
        }
    }

    let video: string | undefined;
    const shardVideo = path.join(mediaDirectory, 'videos', `video_${shardTestIndex}.webm`);
    if (fs.existsSync(shardVideo)) {
        const destinationDirectory = path.join(outputDirectory, 'videos');
        fs.mkdirSync(destinationDirectory, { recursive: true });
        const destinationName = `video_${mergedTestIndex}.webm`;
        fs.copyFileSync(shardVideo, path.join(destinationDirectory, destinationName));
        video = `videos/${destinationName}`;
    }

    let trace: string | undefined;
    const shardTrace = path.join(mediaDirectory, 'traces', `trace_${shardTestIndex}.zip`);
    if (fs.existsSync(shardTrace)) {
        const destinationDirectory = path.join(outputDirectory, 'traces');
        fs.mkdirSync(destinationDirectory, { recursive: true });
        const destinationName = `trace_${mergedTestIndex}.zip`;
        fs.copyFileSync(shardTrace, path.join(destinationDirectory, destinationName));
        trace = `traces/${destinationName}`;
    }

    return { screenshots, video, trace };
}

function collectSuite(
    suite: any,
    describePath: string[] = [],
    mediaDirectory: string = '',
    shardStartIndex: number = 0,
): void {
    const nextPath = suite.title ? [...describePath, suite.title] : describePath;

    for (const spec of suite.specs || []) {
        for (const test of spec.tests || []) {
            const result = test.results?.[0];
            if (!result) continue;

            const status = statusMap[result.status] || 'skipped';
            stats.total++;
            if (status === 'passed') stats.passed++;
            else if (status === 'skipped') stats.skipped++;
            else stats.failed++;

            const shardTestIndex = (tests.length - shardStartIndex) + 1;
            const media = mediaDirectory
                ? copyMediaForShardTest(mediaDirectory, shardTestIndex, tests.length + 1)
                : { screenshots: [] as TestData['screenshots'], video: undefined, trace: undefined };
            const screenshots = media.screenshots;
            const video = media.video;
            const trace = media.trace;

            const steps: StepData[] = (result.steps || [])
                .filter((step: any) => step.category === 'test.step')
                .map((step: any) => ({
                    title: step.title,
                    category: step.category,
                    duration: step.duration || 0,
                    status: step.error ? 'failed' : 'passed',
                    error: step.error?.message,
                    stackTrace: step.error?.stack,
                    startTime: step.startTime ? new Date(step.startTime).toLocaleTimeString() : '',
                }));

            const outputLines = [
                ...(result.stdout || []).map((entry: any) => typeof entry === 'string' ? entry : entry.text),
                ...(result.stderr || []).map((entry: any) => typeof entry === 'string' ? entry : entry.text),
            ].filter(Boolean);

            const file = absoluteFile(spec.file || suite.file || test.location?.file || '');
            const location = `${file}:${spec.line || test.location?.line || 0}`;

            tests.push({
                id: `${spec.id || spec.title}-${tests.length}`,
                title: spec.title,
                fullTitle: [...nextPath, spec.title].filter(Boolean).join(' › '),
                file,
                describePath: nextPath,
                location,
                duration: result.duration || 0,
                status,
                retry: result.retry || 0,
                screenshots,
                steps,
                logs: outputLines,
                video,
                trace,
                error: result.error?.message,
                errorStack: result.error?.stack,
                tags: spec.tags || [],
            });
        }
    }

    for (const child of suite.suites || []) {
        collectSuite(child, nextPath, mediaDirectory, shardStartIndex);
    }
}

const jsonFiles = fs.readdirSync(jsonDirectory)
    .filter((file) => file.endsWith('.json'))
    .map((file) => path.join(jsonDirectory, file));

if (jsonFiles.length === 0) {
    throw new Error(`No JSON shard reports found in ${jsonDirectory}`);
}

for (const jsonFile of jsonFiles) {
    const shardStartIndex = tests.length;
    const shardMatch = path.basename(jsonFile).match(/report-(\d+)\.json$/);
    const shardNumber = shardMatch?.[1];
    const mediaDirectory = shardNumber
        ? path.join(path.dirname(jsonDirectory), `shard-${shardNumber}`, 'custom')
        : '';
    const report = JSON.parse(fs.readFileSync(jsonFile, 'utf8'));
    for (const suite of report.suites || []) {
        collectSuite(suite, [], mediaDirectory, shardStartIndex);
    }
}

async function main(): Promise<void> {
    const now = new Date();
    const reporter = new CustomerTTAReporter();
    const reportPath = await reporter.renderExternalRun({
        runId,
        startTime: now,
        endTime: now,
        tests,
        stats,
        meta: { browser: 'chromium', workers: 1 },
    });

    console.log(`Custom TTA report: ${reportPath}`);
}

main().catch((error) => {
    console.error(error);
    process.exitCode = 1;
});
