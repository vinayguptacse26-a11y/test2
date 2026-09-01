import os
import glob
import re

search_pattern = r'''SF_USERNAME\s*=\s*['"]vinaygupta.cse26.3fac67c2c3c8@agentforce.com['"]\s*\nSF_PASSWORD\s*=\s*['"]Titus233@['"]\s*\nSF_SECURITY_TOKEN\s*=\s*['"]WsuzkLY9Fw98ykQS3vWtVGeI['"]'''
replace_with = '''import os
from dotenv import load_dotenv

load_dotenv()

SF_USERNAME = os.getenv('SF_USERNAME')
SF_PASSWORD = os.getenv('SF_PASSWORD')
SF_SECURITY_TOKEN = os.getenv('SF_SECURITY_TOKEN')'''

for file_path in glob.glob('backend/*.py'):
    with open(file_path, 'r', encoding='utf-8') as f:
        content = f.read()
    
    if re.search(search_pattern, content):
        new_content = re.sub(search_pattern, replace_with, content)
        with open(file_path, 'w', encoding='utf-8') as f:
            f.write(new_content)
        print(f'Updated {file_path}')
