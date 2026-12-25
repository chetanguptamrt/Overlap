# Milestone 0 · Problem validation and reproduction brief

An application can pass tests against its own data and still fail while a deployment changes shared state. The first Overlap scenario asks whether an old replica can read a customer immediately after a new replica creates it. A production incident establishes the risk. The MongoDB fixture below defines a controlled way to test it in Milestone 1.

## Production evidence

**Logto Cloud, 18 July 2024.** Logto applied a database column change before switching production traffic to the new application. Staging and production shared the database. During the transition, the old sign-in API queried the changed schema and returned HTTP 500. The reported incident lasted 35 minutes. Testing the staged version alone leaves the still-serving version's read path unchecked. [Logto incident timeline and analysis](https://blog.logto.io/postmortem-database-breaking-change-causes-500-error)

**Cloudflare, 18 November 2025.** During a gradual database permissions change, updated nodes could produce an oversized Bot Management feature file. Two proxy versions consumed that file differently. FL2 returned HTTP 5xx errors, while FL assigned a zero bot score to all traffic. The proxy migration was incidental to the cause. This case motivates checking the returned value even when HTTP succeeds. [Cloudflare outage analysis](https://blog.cloudflare.com/18-november-2025-outage/)

Amazon's deployment guidance explains how versions that share persistent state can disagree about its format. For Overlap, this means selecting the writer and reader independently and retaining the write across the transition. [AWS Builders’ Library, Ensuring rollback safety during deployments](https://aws.amazon.com/builders-library/ensuring-rollback-safety-during-deployments/)

## Milestone 1 · Proposed MongoDB fixture

The fixture models Logto's old-reader dependency through a document field rename. The names, endpoints, and error code below are synthetic. Logto changed a database column. Its report supplies evidence for the failure mechanism, while the fixture's behavior still needs to be tested.

Start two separately addressable Express versions against one fresh MongoDB database and the same `customers` collection in a disposable Compose project. Wait for both versions to be ready. Send requests directly to each version. Use the IDs returned by the writes, with no migration, restart, or reset between steps.

| Step | Operation | Required observation for the reproduction |
| --- | --- | --- |
| 1 | v1 receives `POST /customers` with `{"name":"Asha"}`. | HTTP 201 with ID A. The stored document has `name` equal to `Asha`. |
| 2 | v1 receives `GET /customers/{A}`. | HTTP 200 with `name` equal to `Asha`. |
| 3 | v2 receives `POST /customers` with `{"displayName":"Rahul"}`. | HTTP 201 with a distinct ID B. MongoDB contains `displayName` equal to `Rahul` and no `name` on B. |
| 4 | v2 receives `GET /customers/{B}`. | HTTP 200 with `displayName` equal to `Rahul`. |
| 5 | v1 receives `GET /customers/{B}` for the same record. | v1 finds B but requires a string `name`. Its explicit missing-field check returns HTTP 500 with `{"code":"MISSING_NAME"}`. |

**Compatibility expectation.** A compatible v1 read of B would return HTTP 200 with `name` equal to `Rahul`. Step 5 deliberately violates that expectation. A successful response with a missing or incorrect name also violates the contract.

**Vitest expectation.** The reproduction test passes only if the stored shapes, both same-version controls, and the exact step 5 failure match the table. That passing test demonstrates an incompatible fixture. A generic 500, a missing record, or an unexpected success fails the reproduction test. A readiness timeout or lost database connection is an execution error. Always attempt to remove the run's containers, network, and volumes and fail the run on cleanup errors.

The reverse direction and a compatible fixture belong to Milestone 3. Restarting the old version against preserved writes belongs to Milestone 5. See the [roadmap](../milestone.md).
