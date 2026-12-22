"""No network or credentials needed."""
import json
import os
import unittest
from unittest.mock import patch
from stream_tts import params,parse

@patch.dict(os.environ,{'SEED_TTS_API_KEY':'fixture','SEED_TTS_VOICE':'example'},clear=True)
class ProviderTest(unittest.TestCase):
    def test_v3(self):
        request=params('test')
        self.assertEqual(json.loads(request.data)['voice_settings']['speed'],.9)
        self.assertEqual(parse([b'data: {"event":"audio","audio":"YWJj"}',
            b'data: {"event":"final","reason":"TTS_STREAM_FINAL_REASON_CLOSED"}']),b'abc')

    def test_openspeech(self):
        os.environ['SEED_TTS_ENDPOINT']='https://openspeech.bytedance.com/api/v3/tts/unidirectional'
        self.assertEqual(json.loads(params('test').data)['req_params']['speaker'],'example')
        self.assertEqual(parse([b'{"code":0,"data":"YWJj"}',b'{"code":20000000}']),b'abc')

    def test_failure(self):
        os.environ['SEED_TTS_ENDPOINT']='https://invalid.example/'
        with self.assertRaises(ValueError):params('test')
        with self.assertRaises(ValueError):parse([b'{"code":500}'])
        with self.assertRaises(ValueError):parse([b'data: {"event":"audio","audio":"YWJj"}'])

if __name__=='__main__': unittest.main()
