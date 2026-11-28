import time
import mysql.connector
from mysql.connector.pooling import MySQLConnectionPool
from mysql.connector.errors import PoolError
from mysql.connector import Error
from fastapi import HTTPException
from config import get_settings

settings = get_settings()

class Database:
    """Gestion du pool de connexions MySQL"""
    
    def __init__(self):
        self.pool = None
    
    def connect(self):
        """Établir le pool de connexions MySQL"""
        try:
            self.pool = MySQLConnectionPool(
                pool_name="attendify_pool",
                pool_size=settings.mysql_pool_size,
                connection_timeout=5,
                pool_reset_session=True,
                host=settings.mysql_host,
                user=settings.mysql_user,
                password=settings.mysql_password,
                database=settings.mysql_database,
                port=settings.mysql_port
            )
            print("✅ Pool de connexions MySQL établi")
            return True
        except Error as e:
            print(f"❌ Erreur de connexion MySQL: {e}")
            self.pool = None
            return False
    
    def disconnect(self):
        """Fermer le pool de connexions MySQL"""
        self.pool = None
        print("✅ Connexion MySQL fermée")
    
    def get_connection(self):
        """Obtenir une connexion du pool"""
        if self.pool is None:
            self.connect()
        if self.pool is None:
            raise HTTPException(status_code=503, detail="Database service unavailable")
        
        start_time = time.time()
        while True:
            try:
                return self.pool.get_connection()
            except PoolError:
                if time.time() - start_time >= 3.0:
                    raise HTTPException(status_code=503, detail="Database service unavailable")
                time.sleep(0.05)
    
    def execute_query(self, query, params=None):
        """Exécuter une requête (INSERT, UPDATE, DELETE)"""
        conn = self.get_connection()
        try:
            cursor = conn.cursor()
            try:
                if params:
                    cursor.execute(query, params)
                else:
                    cursor.execute(query)
                conn.commit()
                return cursor.lastrowid
            finally:
                cursor.close()
        except Exception as e:
            print(f"❌ Erreur d'exécution: {e}")
            raise
        finally:
            conn.close()
    
    def fetch_one(self, query, params=None):
        """Récupérer une ligne"""
        conn = self.get_connection()
        try:
            cursor = conn.cursor(dictionary=True)
            try:
                if params:
                    cursor.execute(query, params)
                else:
                    cursor.execute(query)
                return cursor.fetchone()
            finally:
                cursor.close()
        except Exception as e:
            print(f"❌ Erreur fetch_one: {e}")
            raise
        finally:
            conn.close()
    
    def fetch_all(self, query, params=None):
        """Récupérer toutes les lignes"""
        conn = self.get_connection()
        try:
            cursor = conn.cursor(dictionary=True)
            try:
                if params:
                    cursor.execute(query, params)
                else:
                    cursor.execute(query)
                return cursor.fetchall()
            finally:
                cursor.close()
        except Exception as e:
            print(f"❌ Erreur fetch_all: {e}")
            raise
        finally:
            conn.close()

# Instance globale
db = Database()
