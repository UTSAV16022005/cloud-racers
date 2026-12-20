import unittest

from scripts.fixtures import read


class FarmerMessages(unittest.TestCase):
    def test_approval_before_announcement(self):
        frames = read("replay")
        self.assertNotIn("20:00–20:45", frames[0]["messages"]["A"]["en"])
        self.assertIn("20:00–20:45", frames[1]["messages"]["A"]["en"])
        for language in ("en", "hi"):
            self.assertNotIn("20:45–21:15", frames[3]["messages"]["C"][language])
            self.assertNotIn("21:30–22:00", frames[4]["messages"]["C"][language])
            self.assertIn("21:30–22:00", frames[5]["messages"]["C"][language])
            self.assertIn("v6", frames[5]["messages"]["C"][language])
        self.assertIn("Ignore", frames[3]["messages"]["C"]["en"])
        self.assertIn("No turn", frames[4]["messages"]["B"]["en"])

    def test_ack_is_only_receipt(self):
        frames = read("replay")
        self.assertEqual(frames[5]["fields"], frames[6]["fields"])
        self.assertIn("confirmed", frames[6]["messages"]["C"]["en"])
        self.assertIn("complete", frames[7]["messages"]["C"]["en"])
        self.assertIn("No turn", frames[8]["messages"]["B"]["en"])
