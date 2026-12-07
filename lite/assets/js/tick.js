/* TrooCRO Lite: a steady clock for the scan screen. Browsers slow timers in a background tab to about once a minute;
   a worker's timer keeps running, so the report is picked up and the "ready" notification sent on time. */
setInterval(function () { postMessage(0); }, 500);
