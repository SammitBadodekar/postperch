"""PostPerch API client. Uses only the Python standard library."""
import json
from urllib.parse import quote, urlencode
from urllib.request import Request, urlopen


class PostPerch:
    def __init__(self, key, base="https://postperch.xyz"):
        self.key = key
        self.base = base.rstrip("/")

    def request(self, path, data=None):
        req = Request(self.base + "/v1/" + path,
                      data=json.dumps(data).encode() if data is not None else None,
                      headers={"Authorization": "Bearer " + self.key, "Content-Type": "application/json"})
        with urlopen(req, timeout=150) as res:
            return res.read() if path.startswith("attachments/") else json.load(res)

    def inboxes(self):
        return self.request("inboxes")

    def create(self, name, domain=None):
        return self.request("inboxes", {"name": name, "domain": domain})

    def messages(self, inbox_id=None, offset=0):
        params = {"offset": offset}
        if inbox_id:
            params["inbox_id"] = inbox_id
        return self.request("messages?" + urlencode(params))

    def read(self, message_id):
        return self.request("messages/" + quote(message_id, safe=""))

    def download(self, attachment_id):
        return self.request("attachments/" + quote(attachment_id, safe=""))

    def send(self, inbox_id, to, subject, body):
        return self.request("send", dict(inbox_id=inbox_id, to=to, subject=subject, body=body))

    def reply(self, message_id, body):
        return self.request("messages/" + quote(message_id, safe="") + "/reply", {"body": body})

    def wait(self, after="0", seconds=120):
        return self.request("wait?" + urlencode(dict(after=after, seconds=seconds)))

    def listen(self, after="0"):
        while True:
            for event in self.wait(after):
                yield event
                after = event["id"]
