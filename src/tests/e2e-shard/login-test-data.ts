import loginTestData from '@testdata/logintestdata.json';

export function getLoginCredentials(username: string) {
    const user = loginTestData.find((record) => record.username === username);
    if (!user) {
        throw new Error(`Login test data is missing ${username}`);
    }

    return user;
}
