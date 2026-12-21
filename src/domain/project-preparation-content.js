// Reviewed Phase 1B copy. Example resume, JD and answers deliberately excluded.
export const PROJECT_TOPICS = Object.freeze([
  {
    "key": "widget",
    "role": "frontend-engineer",
    "title": "Server-driven checkout",
    "headline": "Keeping checkout usable",
    "goal": "what the customer sees when a widget cannot load",
    "open": "Which part of the checkout screen did you personally work on?",
    "q": [
      "What should a customer see if one checkout widget fails to load?",
      "When would you hide a failed checkout widget instead of stopping checkout?",
      "An older app receives a required widget it cannot display. What should happen to checkout?"
    ],
    "test": "How would you test that an older app cannot bypass a required step?"
  },
  {
    "key": "search",
    "role": "frontend-engineer",
    "title": "Search suggestions",
    "headline": "Showing the right results",
    "goal": "which results the customer sees as they type",
    "open": "Which part of the search experience did you personally work on?",
    "q": [
      "What should the search box show while a suggestion request is still loading?",
      "What do users gain or lose if you keep old suggestions visible during a new request?",
      "A slower response arrives after newer suggestions are visible. How do you keep the results correct?"
    ],
    "test": "How would you test that clearing the input also invalidates an outstanding response?"
  },
  {
    "key": "order",
    "role": "backend-engineer",
    "title": "Order creation API",
    "headline": "Preventing duplicate orders",
    "goal": "how the service recognises a repeated order request",
    "open": "Which part of order creation did you personally work on?",
    "q": [
      "What should a retry return when the order already exists?",
      "What trade-off did you consider when deciding how long to remember a request?",
      "Two servers receive the same request together. What prevents a second order?"
    ],
    "test": "How would you test a retry that arrives before the first transaction commits?"
  },
  {
    "key": "queue",
    "role": "backend-engineer",
    "title": "Notification worker",
    "headline": "Recovering failed deliveries",
    "goal": "how the worker deals with a failed notification",
    "open": "Which part of the notification worker did you personally work on?",
    "q": [
      "What should the worker do after a temporary delivery failure?",
      "How would you choose between retrying immediately and waiting?",
      "The provider accepts a notification just before the worker crashes. What happens on redelivery?"
    ],
    "test": "How would you test a retry that falls outside the provider’s deduplication window?"
  },
  {
    "key": "tracking",
    "role": "fullstack-engineer",
    "title": "Order confirmation",
    "headline": "Recovering an order after refresh",
    "goal": "how a click becomes a confirmed order on screen",
    "open": "Which part of the checkout flow did you personally work on?",
    "q": [
      "What should the page show while the order API is still processing the request?",
      "When would you check order status instead of retrying order creation?",
      "The order is saved but the browser times out. How does a refreshed page find the right order?"
    ],
    "test": "How would you verify the page shows one confirmed order after two rapid retries?"
  },
  {
    "key": "upload",
    "role": "fullstack-engineer",
    "title": "Resumable uploads",
    "headline": "Resuming an interrupted upload",
    "goal": "how the page and API agree on upload progress",
    "open": "Which part of the upload flow did you personally work on?",
    "q": [
      "How does the page know which parts the server has received?",
      "When should the page trust the server’s progress over its local progress?",
      "The server saves a part but the browser misses confirmation. How does the next upload resume safely?"
    ],
    "test": "How would you verify that an interrupted final step never shows a broken file as complete?"
  }
]);
export const projectTopic = key => PROJECT_TOPICS.find(t => t.key === key);
