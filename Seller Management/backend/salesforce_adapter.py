from simple_salesforce import Salesforce

class SalesforceManager:
    def __init__(self, username, password, security_token, domain='login'):
        """Initializes the connection to Salesforce."""
        print("Connecting to Salesforce...")
        try:
            self.sf = Salesforce(
                username=username, 
                password=password, 
                security_token=security_token, 
                domain=domain
            )
            print("Connected successfully!\n")
        except Exception as e:
            print(f"Authentication failed: {e}")
            raise

    # Generalized Methods
    def create_record(self, object_name, data):
        """Creates a new record for a given object and returns the ID."""
        print(f"--- CREATING {object_name} ---")
        try:
            sf_object = getattr(self.sf, object_name)
            response = sf_object.create(data)
            if response.get('success'):
                record_id = response.get('id')
                print(f"Success! {object_name} created with ID: {record_id}\n")
                return record_id
            else:
                print(f"Failed to create {object_name}.")
                return None
        except Exception as e:
            print(f"Error creating {object_name}: {e}\n")
            return None

    def get_record(self, object_name, record_id, fields=None):
        """Fetches and prints a record by its ID."""
        print(f"--- FETCHING {object_name} ({record_id}) ---")
        fields_str = ", ".join(fields) if fields else "Id, Name"
        query = f"SELECT {fields_str} FROM {object_name} WHERE Id = '{record_id}'"
        try:
            response = self.sf.query(query)
            if response['totalSize'] > 0:
                record = response['records'][0]
                print("Record Details:")
                for key, val in record.items():
                    if key != 'attributes':
                        print(f" - {key}: {val}")
                print()
                return record
            else:
                print("No records found.\n")
                return None
        except Exception as e:
            print(f"Error fetching {object_name}: {e}\n")
            return None

    def update_record(self, object_name, record_id, update_data):
        """Updates an existing record with new data."""
        print(f"--- UPDATING {object_name} ({record_id}) ---")
        try:
            sf_object = getattr(self.sf, object_name)
            sf_object.update(record_id, update_data)
            print(f"Success! {object_name} updated.\n")
            return True
        except Exception as e:
            print(f"Error updating {object_name}: {e}\n")
            return False

    def delete_record(self, object_name, record_id):
        """Deletes a record by its ID."""
        print(f"--- DELETING {object_name} ({record_id}) ---")
        try:
            sf_object = getattr(self.sf, object_name)
            sf_object.delete(record_id)
            print(f"Success! {object_name} deleted.\n")
            return True
        except Exception as e:
            print(f"Error deleting {object_name}: {e}\n")
            return False

    # Backward compatibility with original user snippet
    def create_account(self, account_data):
        return self.create_record("Account", account_data)

    def get_account(self, record_id):
        return self.get_record("Account", record_id, ["Id", "Name", "Phone", "Industry", "Description"])

    def update_account(self, record_id, update_data):
        return self.update_record("Account", record_id, update_data)

    def delete_account(self, record_id):
        return self.delete_record("Account", record_id)
