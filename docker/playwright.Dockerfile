FROM mcr.microsoft.com/playwright:v1.64.1-noble

WORKDIR /work

ENV CI=1

COPY package.json package-lock.json ./
RUN npm ci --include=dev --no-audit --no-fund

COPY . .

CMD ["npx", "playwright", "test", "src/tests/e2e-shard", "--workers=1", "--reporter=blob"]
