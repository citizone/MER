export interface DatabaseConfig {
    host: string;
    port: number;
    uri: string;
}
export declare const database_config: () => {
    database: {
        host: any;
        port: any;
        uri: any;
    };
};
