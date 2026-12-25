// Board only: the buttons on top also work from these pages.
addEventListener('message', e => { if (e.source === parent && e.data?.jump) location.href = 'index.html#go-' + e.data.jump });
