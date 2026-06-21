# mockai

mockai is a single command terminal application that spins up a local API mock server powered by Gemini. Describe the endpoint and the data you need, and mockai generates realistic JSON and serves it on your machine.

## Requirements

You need Node.js 18 or newer and a Gemini API key from Google AI Studio.

## Installation

Clone or download this project, then install dependencies:

```bash
cd mockai
npm install
```

## Environment setup

mockai reads configuration from a `.env` file in the project root.

1. Copy the example file:

```bash
cp .env.example .env
```

2. Open `.env` and set your key:

```env
GEMINI_API_KEY=your_api_key_here
```

3. Get a free key at [Google AI Studio](https://aistudio.google.com/apikey) if you do not have one yet.

The application loads variables automatically through `dotenv`. You can also export `GEMINI_API_KEY` in your shell instead of using a file.

## Development

Run the interactive CLI with hot reload:

```bash
npm run dev
```

Build for production:

```bash
npm run build
```

Run the compiled output:

```bash
npm start
```

## How it works

When you start mockai, the terminal asks two questions:

1. **Route:** The API path to mock, for example `/api/v1/products`.
2. **Description:** A plain language description of the JSON you want, including fields, counts, and sample value style.

mockai sends your description to the Gemini 2.5 Flash model with a JSON response mode, parses the result, and stores it in memory. An Express server starts on port 3000 and returns that payload on your route for GET, POST, PUT, PATCH, and DELETE requests.

Any other path returns a helpful JSON error that lists the active mock routes.

## Example session

```bash
npm run dev
```

Answer the prompts, then query your mock endpoint:

```bash
curl http://localhost:3000/api/v1/products
```

Keep the terminal running while you develop. Closing it stops the mock server.

## Project structure

```
mockai/
├── .env.example          Template for local environment variables
├── package.json          Dependencies and npm scripts
├── tsconfig.json         TypeScript compiler settings
└── src/
    ├── index.ts          Entry point and API key validation
    ├── server.ts         Prompts, Express server, terminal UI
    └── ai.ts             Gemini client and JSON generation
```

## Scripts

**`npm run dev`**  
Starts the CLI with `tsx watch` for local development.

**`npm run build`**  
Compiles TypeScript into the `dist/` folder.

**`npm start`**  
Runs the compiled application from `dist/`.

## Configuration reference

**`GEMINI_API_KEY`** (required)  
Your Gemini Developer API key. Set this in `.env` or export it in your shell.

The server listens on `http://localhost:3000`. The mock route is chosen during the interactive setup.

## Troubleshooting

**Missing GEMINI_API_KEY**

Create or update `.env` using `.env.example`, then set a valid key and run `npm run dev` again.

**Empty or invalid JSON from Gemini**

Use a more specific data description. Include field names, types, array length, and example value style.

**Route not found**

Confirm you are calling the exact path you entered at setup, including the leading slash.

## License

MIT
