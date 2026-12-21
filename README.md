# Log Deva

[![npm](https://img.shields.io/npm/v/@indra.ai/deva.log)](https://www.npmjs.com/package/@indra.ai/deva.log) [![Tests](https://github.com/indraai/deva.log/actions/workflows/test.yml/badge.svg)](https://github.com/indraai/deva.log/actions/workflows/test.yml) [![Publish](https://github.com/indraai/deva.license/actions/workflows/publish.yml/badge.svg)](https://github.com/indraai/deva.log/actions/workflows/publish.yml)

This is the README file for Log Deva, a component of the Deva system.

Log Deva is a component of the Deva system designed to handle logging and event tracking. It provides functionalities for logging various events and actions within the Deva ecosystem. With Log Deva, you can easily track and monitor the activity and progress of your Deva agents. It offers listeners for question, ask, and answer events, allowing you to capture and log important information.

## Overview
Log Deva is designed to handle logging and event tracking within the Deva ecosystem. It provides functionalities for logging various events and actions that occur within the system.

install: `npm i @indra.ai/deva.log --save`

usage: 
```js
import log from '@indra.ai/deva.log';
```

## Requirements

- Node.js with npm. Log Deva's `package.json` sets `"node": ">=22"` and `"npm": ">=9.5.1"`. Deva Core declares `"node": ">=22"` and `"npm": ">=9.5.1"` in its own `package.json`.
- A project with `"type": "module"` in its `package.json`. Log Deva is an ES module.
- `@indra.ai/deva` (Deva Core) and `mongodb`. Both install with Log Deva.
- A MongoDB server if you want the logs saved. A local `mongod` at `mongodb://127.0.0.1:27017` is enough.

## Two licenses

A running Deva carries two separate licenses, and each is checked on its own.

- **The core license** comes through the client data as `client.VLA`. Deva Core checks it against the core package's VLA at the start of `init`.
- **The agent license** comes through the license feature data as `features.license.devas.log`. Deva Core checks it against the VLA in Log Deva's own `package.json` right after the features load and before `onInit`. Log Deva has no `onInit` of its own, so it has no license check of its own to change or remove.

The agent check compares the sha256 of the whole VLA object, so every field has to match exactly.

## Configuration

Log Deva reads two features from the client you pass to `init()`. The feature data loader puts them in the client, and Deva Core loads them into the Deva at startup, so both must be there before `init()` runs.

```json
"features": {
	"license": {
		"concerns": [],
		"global": [],
		"devas": {
			"log": {"uid": "62447905764548135244"}
		}
	},
	"log": {
		"concerns": [],
		"global": {
			"mongo": {
				"uri": "mongodb://127.0.0.1:27017",
				"database": "LogDeva"
			}
		},
		"devas": {}
	}
}
```

- `license.devas.log` is the agent VLA. The short form above only shows where it goes. It must be the full `VLA` object from this package's `package.json`, for example:

```js
import pkg from '@indra.ai/deva.log/package.json' with {type:'json'};

const devas = {log: pkg.VLA}; // goes in features.license.devas
```

- `log.global.mongo.uri` is the MongoDB connection string. If it is not set, Log Deva still comes online but builds no MongoDB client, and nothing is saved.
- `log.global.mongo.database` is the database name Log Deva writes to. `onReady` stores it in `this.vars.database` as `${database}_${client_id}`.

## Load it

```js
import LogDeva from '@indra.ai/deva.log';

const data = await LogDeva.init(client); // client data provided by your loader
console.log(data.id.uid);
```

When the license checks pass, Log Deva walks start, enter, done and ready. In `onReady` it reads `this.log().global?.mongo`, builds a `MongoClient` in `this.modules.client` when `uri` is set, sets `this.vars.database` to `${database}_${client_id}`, and prompts `🪵 Log Deva Ready > VLA:62447905764548135244`.

Log Deva listens on its own event bus. When it is loaded as a child Deva, Deva Core gives it the parent's event bus, so it hears the questions, answers and asks of every Deva on that bus.

To shut it down:

```js
await LogDeva.stop();
```

`onStop` closes the MongoDB client, if there is one, before Deva Core finishes the stop chain.

## When Log Deva refuses to start

If the agent license check fails, Deva Core prompts the message, stops the Deva, and `init()` resolves with that message.

| You see | Why |
| --- | --- |
| `❌ Bad Personal VLA` | `features.license.devas` is there but has no `log` entry. |
| `❌ Invalid VLA Check` | The `log` entry doesn't match this package's VLA, or the license feature has no `devas`. |

A stopped Deva can start again. Call `init()` again with a client whose license data passes the check. Log Deva registers its listeners again and builds a new MongoDB client in `onReady`.

## What it logs

Log Deva has three listeners. Each copies the packet it hears and hands it to `log_write`, which saves it to the collection of the same name. Log Deva doesn't log errors. It leaves them to Error Deva.

| Event | Collection | What is saved |
| --- | --- | --- |
| `devacore:question` | `question` | The question packet, with its `q` built and stamped, from every `question()` call. |
| `devacore:answer` | `answer` | The packet with both `q` and the stamped `a`, from every answer. |
| `devacore:ask` | `ask` | The answer that comes back when one Deva asks another with `#key method`. |

The listeners don't wait on the insert, so a slow database never holds up a question or an answer.

If there is no MongoDB client, `log_write` returns `false` without writing. If the insert fails, `log_write` rejects with the database error, and the write still leaves `this.vars.pending`. The listeners don't wait on the insert and don't catch the rejection, so a failed insert is loud.

## Inside Log Deva

| Name | Kind | What it does |
| --- | --- | --- |
| `devacore:question` | listener | Calls `this.func.log_write('question', packet)`. |
| `devacore:answer` | listener | Calls `this.func.log_write('answer', packet)`. |
| `devacore:ask` | listener | Calls `this.func.log_write('ask', packet)`. |
| `log_write(type, packet)` | func | Inserts `packet` into the `type` collection of `this.vars.database`. Returns the insert result, or `false` with no client. A failed insert rejects. |
| `translate`, `parse`, `process` | utils | Each returns its input trimmed. |
| `onReady` | lifecycle | Builds the MongoDB client from the log feature data and prompts the ready message. |
| `onStop` | lifecycle | Closes the MongoDB client, then calls `this.close(data, resolve)`. |
| `modules.client` | module | The `MongoClient`, set in `onReady` when a `uri` is given. |

`methods` and `devas` are empty.

The `vars` in `package.json` hold:

- `messages`: the prompt text for `init`, `start`, `enter`, `ready`, `stop`, `exit`, `done` and `error`.
- `ask`: settings carried in the agent data.
- `context`: empty.

`this.vars.database` is set in `onReady` to `${database}_${client_id}`, using the database name from the log feature data.

## Testing

Start a local MongoDB, then run:

```bash
npm test
```

`npm test` runs `node --test`. The tests use `mongodb://127.0.0.1:27017` by default. To use another server, set `MONGO_URI`:

```bash
MONGO_URI="mongodb://127.0.0.1:27018" npm test
```

The tests always write to their own database, `deva_log_test_${client.id}`, and drop it when they finish. Only the server can change, so the cleanup never touches another database. If MongoDB can't be reached, the four MongoDB tests are skipped with a message and the rest still run.

The tests build a stub client in code from the core VLA in `@indra.ai/deva/package.json` and the VLA in this package's `package.json`, so no client file is needed. They cover:

- log builds as a Deva and waits offline before init
- log data has no placeholders left
- log comes online and walks to ready
- log agent matches the package
- log utils answer with trimmed text
- log help pages name the Deva and carry the package license
- log_write saves a packet to the test database (MongoDB)
- log_write without a database returns false
- a question is written to the question collection (MongoDB)
- a devacore:answer event is written to the answer collection (MongoDB)
- a devacore:ask event is written to the ask collection (MongoDB)
- a failed insert fails loudly and leaves the pending set
- log stops through the full chain and closes the database
- log refuses to start with a bad agent VLA
- log refuses to start without its agent VLA

The test for `log_write` without a database runs in a child process with a 15 second timeout, so a write that never returns fails that one test instead of holding up the rest. The failed insert test loads a fresh Log Deva and points it at a port that refuses connections, so it runs with or without MongoDB. It checks that `log_write` rejects with `MongoServerSelectionError` and that the pending set is empty afterward.

## Files

| File | What it holds |
| --- | --- |
| `index.js` | The Log Deva. |
| `package.json` | Package info, the package VLA, and the agent and vars data under `data`. |
| `feature/methods.js` | Feature methods that the feature loader binds at runtime (empty for now). |
| `help/main.feecting` | The main help page and the license block. |
| `help/corpus.feecting` | The help corpus. |
| `index.test.js` | The tests. |
| `assets/` | The emoji, avatar, background and main images. |
| `LICENSE.md` | The license. |

Thank you for choosing Log Deva for your logging and event tracking needs. If you have any further questions or need assistance, feel free to reach out.

Copyright ©2000-2026 Quinn Michaels; All rights reserved.  
Owner Signature Required For Lawful Use.  
Distributed under VLA:62447905764548135244 LICENSE.md  
Wednesday, December 2, 2026 - 11:42:32 AM PST